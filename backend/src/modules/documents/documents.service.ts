import mongoose from 'mongoose';
import { supportsTransactions } from '../../config/db';
import { documentChunkingService } from '../../services/documentChunking/documentChunking.service';
import { documentParserService } from '../../services/documentParser/documentParser.service';
import { embeddingsService } from '../../services/embeddings/embeddings.service';
import { storageProvider } from '../../services/fileStorage';
import { BadRequestError, ForbiddenError, NotFoundError } from '../../utils/errors';
import { validateUploadedFile } from '../../utils/fileValidation';
import { logger } from '../../utils/logger';
import { ConversationModel } from '../conversations/conversation.model';
import { DocumentVersionModel, IDocumentVersion } from '../documentVersions/documentVersion.model';
import { DocumentModel, IDocument } from './document.model';
import { DocumentChunkModel } from './documentChunk.model';
import { ListDocumentsQuery } from './documents.validation';

export interface DocumentDto {
  id: string;
  userId: string;
  originalFilename: string;
  mimeType: string;
  fileSize: number;
  storageKey: string;
  processingStatus: string;
  processingError: string | null;
  activeVersionId: string | null;
  activeVersionNumber: number;
  latestVersionNumber: number;
  pageCount: number;
  chunkCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface DocumentVersionDto {
  id: string;
  documentId: string;
  versionNumber: number;
  originalFilename: string;
  mimeType: string;
  fileSize: number;
  processingStatus: string;
  processingError: string | null;
  pageCount: number;
  chunkCount: number;
  isActive: boolean;
  activatedAt: Date | null;
  createdAt: Date;
}

function toDocumentDto(doc: IDocument): DocumentDto {
  return {
    id: doc._id.toString(),
    userId: doc.userId.toString(),
    originalFilename: doc.originalFilename,
    mimeType: doc.mimeType,
    fileSize: doc.fileSize,
    storageKey: doc.storageKey,
    processingStatus: doc.processingStatus,
    processingError: doc.processingError,
    activeVersionId: doc.activeVersionId ? doc.activeVersionId.toString() : null,
    activeVersionNumber: doc.activeVersionNumber,
    latestVersionNumber: doc.latestVersionNumber,
    pageCount: doc.pageCount,
    chunkCount: doc.chunkCount,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

function toVersionDto(version: IDocumentVersion): DocumentVersionDto {
  return {
    id: version._id.toString(),
    documentId: version.documentId.toString(),
    versionNumber: version.versionNumber,
    originalFilename: version.originalFilename,
    mimeType: version.mimeType,
    fileSize: version.fileSize,
    processingStatus: version.processingStatus,
    processingError: version.processingError,
    pageCount: version.pageCount,
    chunkCount: version.chunkCount,
    isActive: version.isActive,
    activatedAt: version.activatedAt,
    createdAt: version.createdAt,
  };
}

export class DocumentsService {
  private async getOwnedDocument(userId: string, documentId: string): Promise<IDocument> {
    if (!mongoose.Types.ObjectId.isValid(documentId)) {
      throw new BadRequestError('Invalid document ID');
    }

    const doc = await DocumentModel.findById(documentId);
    if (!doc) {
      throw new NotFoundError('Document not found');
    }
    if (doc.userId.toString() !== userId) {
      throw new ForbiddenError('You do not have permission to access this document');
    }
    return doc;
  }

  private async ingestVersion(params: {
    userId: string;
    documentId: mongoose.Types.ObjectId;
    version: IDocumentVersion;
    buffer: Buffer;
    mimeType: string;
    originalFilename: string;
  }): Promise<{ pageCount: number; chunkCount: number }> {
    const { userId, documentId, version, buffer, mimeType, originalFilename } = params;

    version.processingStatus = 'PROCESSING';
    await version.save();

    try {
      const parsed = await documentParserService.parse(buffer, mimeType, originalFilename);
      const chunks = documentChunkingService.chunkPages(parsed.pages);

      if (chunks.length === 0) {
        throw new BadRequestError('No indexable text chunks could be generated from this document');
      }

      const embeddings = await embeddingsService.embedTexts(chunks.map((c) => c.content));
      if (embeddings.length !== chunks.length) {
        throw new Error('Embedding count mismatch during document ingestion');
      }

      const userObjectId = new mongoose.Types.ObjectId(userId);
      const chunkDocs = chunks.map((chunk, idx) => ({
        userId: userObjectId,
        documentId,
        documentVersionId: version._id,
        versionNumber: version.versionNumber,
        isActiveVersion: false,
        chunkIndex: chunk.chunkIndex,
        pageNumber: chunk.pageNumber,
        content: chunk.content,
        embedding: embeddings[idx],
        metadata: {
          documentName: originalFilename,
          sectionTitle: chunk.sectionTitle,
          hasTable: chunk.hasTable,
          charStart: chunk.charStart,
          charEnd: chunk.charEnd,
          tokenEstimate: chunk.tokenEstimate,
        },
      }));

      await DocumentChunkModel.insertMany(chunkDocs, { ordered: true });

      return {
        pageCount: parsed.pageCount,
        chunkCount: chunkDocs.length,
      };
    } catch (err) {
      // Clean up any partial chunks for this failed version
      await DocumentChunkModel.deleteMany({ documentVersionId: version._id });
      const message = err instanceof Error ? err.message : 'Document processing failed';
      version.processingStatus = 'FAILED';
      version.processingError = message;
      version.isActive = false;
      await version.save();
      throw err;
    }
  }

  private async activateVersionAtomically(params: {
    doc: IDocument;
    newVersion: IDocumentVersion;
    pageCount: number;
    chunkCount: number;
    originalFilename: string;
    mimeType: string;
    fileSize: number;
    storageKey: string;
  }): Promise<IDocument> {
    const {
      doc,
      newVersion,
      pageCount,
      chunkCount,
      originalFilename,
      mimeType,
      fileSize,
      storageKey,
    } = params;

    const now = new Date();
    const useTx = await supportsTransactions();

    const executeSwitch = async (session?: mongoose.ClientSession) => {
      const opts = session ? { session } : undefined;

      // Deactivate previous version records and chunks
      await DocumentVersionModel.updateMany(
        { documentId: doc._id, _id: { $ne: newVersion._id }, isActive: true },
        { $set: { isActive: false } },
        opts
      );

      // Activate new version chunks
      await DocumentChunkModel.updateMany(
        { documentVersionId: newVersion._id },
        { $set: { isActiveVersion: true } },
        opts
      );

      // Remove obsolete chunks/embeddings from prior versions
      await DocumentChunkModel.deleteMany(
        { documentId: doc._id, documentVersionId: { $ne: newVersion._id } },
        opts
      );

      await DocumentVersionModel.updateOne(
        { _id: newVersion._id },
        {
          $set: {
            isActive: true,
            activatedAt: now,
            processingStatus: 'COMPLETED',
            processingError: null,
            pageCount,
            chunkCount,
          },
        },
        opts
      );

      await DocumentModel.updateOne(
        { _id: doc._id },
        {
          $set: {
            originalFilename,
            mimeType,
            fileSize,
            storageKey,
            activeVersionId: newVersion._id,
            activeVersionNumber: newVersion.versionNumber,
            latestVersionNumber: newVersion.versionNumber,
            processingStatus: 'COMPLETED',
            processingError: null,
            pageCount,
            chunkCount,
          },
        },
        opts
      );
    };

    if (useTx) {
      const session = await mongoose.startSession();
      try {
        await session.withTransaction(async () => {
          await executeSwitch(session);
        });
      } finally {
        await session.endSession();
      }
    } else {
      await executeSwitch();
    }

    const updated = await DocumentModel.findById(doc._id);
    if (!updated) {
      throw new NotFoundError('Document disappeared after version activation');
    }
    return updated;
  }

  async uploadDocument(userId: string, file?: Express.Multer.File): Promise<DocumentDto> {
    const { resolvedMimeType, originalFilename } = validateUploadedFile(file);
    const buffer = file!.buffer;

    const documentId = new mongoose.Types.ObjectId();
    const versionId = new mongoose.Types.ObjectId();

    const stored = await storageProvider.save({
      userId,
      documentId: documentId.toString(),
      versionNumber: 1,
      originalFilename,
      mimeType: resolvedMimeType,
      buffer,
    });

    const doc = await DocumentModel.create({
      _id: documentId,
      userId: new mongoose.Types.ObjectId(userId),
      originalFilename,
      mimeType: resolvedMimeType,
      fileSize: stored.size,
      storageKey: stored.storageKey,
      activeVersionId: null,
      activeVersionNumber: 0,
      latestVersionNumber: 1,
      processingStatus: 'UPLOADED',
      processingError: null,
      pageCount: 0,
      chunkCount: 0,
    });

    const version = await DocumentVersionModel.create({
      _id: versionId,
      documentId: doc._id,
      userId: doc.userId,
      versionNumber: 1,
      originalFilename,
      mimeType: resolvedMimeType,
      fileSize: stored.size,
      storageKey: stored.storageKey,
      processingStatus: 'UPLOADED',
      processingError: null,
      isActive: false,
    });

    doc.processingStatus = 'PROCESSING';
    await doc.save();

    try {
      const { pageCount, chunkCount } = await this.ingestVersion({
        userId,
        documentId: doc._id,
        version,
        buffer,
        mimeType: resolvedMimeType,
        originalFilename,
      });

      const activated = await this.activateVersionAtomically({
        doc,
        newVersion: version,
        pageCount,
        chunkCount,
        originalFilename,
        mimeType: resolvedMimeType,
        fileSize: stored.size,
        storageKey: stored.storageKey,
      });

      return toDocumentDto(activated);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Document processing failed';
      doc.processingStatus = 'FAILED';
      doc.processingError = message;
      await doc.save();

      logger.error('Document ingestion failed', {
        userId,
        documentId: doc._id.toString(),
        reason: message,
      });

      return toDocumentDto(doc);
    }
  }

  async replaceDocument(
    userId: string,
    documentId: string,
    file?: Express.Multer.File
  ): Promise<DocumentDto> {
    const doc = await this.getOwnedDocument(userId, documentId);
    const { resolvedMimeType, originalFilename } = validateUploadedFile(file);
    const buffer = file!.buffer;

    const nextVersionNumber = doc.latestVersionNumber + 1;
    const stored = await storageProvider.save({
      userId,
      documentId: doc._id.toString(),
      versionNumber: nextVersionNumber,
      originalFilename,
      mimeType: resolvedMimeType,
      buffer,
    });

    const newVersion = await DocumentVersionModel.create({
      documentId: doc._id,
      userId: doc.userId,
      versionNumber: nextVersionNumber,
      originalFilename,
      mimeType: resolvedMimeType,
      fileSize: stored.size,
      storageKey: stored.storageKey,
      processingStatus: 'UPLOADED',
      processingError: null,
      isActive: false,
    });

    // Reserve version number on parent doc without disturbing activeVersionId
    doc.latestVersionNumber = nextVersionNumber;
    await doc.save();

    const oldStorageKeys = (
      await DocumentVersionModel.find({
        documentId: doc._id,
        _id: { $ne: newVersion._id },
      }).select('storageKey')
    ).map((v) => v.storageKey);

    try {
      const { pageCount, chunkCount } = await this.ingestVersion({
        userId,
        documentId: doc._id,
        version: newVersion,
        buffer,
        mimeType: resolvedMimeType,
        originalFilename,
      });

      const updated = await this.activateVersionAtomically({
        doc,
        newVersion,
        pageCount,
        chunkCount,
        originalFilename,
        mimeType: resolvedMimeType,
        fileSize: stored.size,
        storageKey: stored.storageKey,
      });

      // Clean up superseded stored files outside the DB transaction
      for (const oldKey of oldStorageKeys) {
        if (oldKey && oldKey !== stored.storageKey) {
          await storageProvider.delete(oldKey).catch((cleanupErr) => {
            logger.warn('Failed to delete superseded storage file', {
              documentId,
              reason: cleanupErr instanceof Error ? cleanupErr.message : 'unknown',
            });
          });
        }
      }

      return toDocumentDto(updated);
    } catch (err) {
      // Failed replacement MUST NOT disturb the previously active version!
      await storageProvider.delete(stored.storageKey).catch(() => undefined);
      throw err;
    }
  }

  async listDocuments(
    userId: string,
    query: ListDocumentsQuery
  ): Promise<{
    documents: DocumentDto[];
    pagination: { page: number; limit: number; total: number; totalPages: number };
  }> {
    const filter: Record<string, unknown> = {
      userId: new mongoose.Types.ObjectId(userId),
    };

    if (query.status && query.status !== 'ALL') {
      filter.processingStatus = query.status;
    }

    if (query.mimeType) {
      filter.mimeType = query.mimeType;
    }

    if (query.search) {
      const escaped = query.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.originalFilename = { $regex: escaped, $options: 'i' };
    }

    const skip = (query.page - 1) * query.limit;
    const [docs, total] = await Promise.all([
      DocumentModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(query.limit),
      DocumentModel.countDocuments(filter),
    ]);

    return {
      documents: docs.map(toDocumentDto),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  }

  async getDocumentById(userId: string, documentId: string): Promise<DocumentDto> {
    const doc = await this.getOwnedDocument(userId, documentId);
    return toDocumentDto(doc);
  }

  async getDocumentVersions(userId: string, documentId: string): Promise<DocumentVersionDto[]> {
    const doc = await this.getOwnedDocument(userId, documentId);
    const versions = await DocumentVersionModel.find({
      documentId: doc._id,
      userId: doc.userId,
    }).sort({ versionNumber: -1 });

    return versions.map(toVersionDto);
  }

  async getDocumentPages(
    userId: string,
    documentId: string
  ): Promise<{
    document: DocumentDto;
    pages: Array<{ pageNumber: number; chunks: Array<{ id: string; chunkIndex: number; content: string; sectionTitle?: string; hasTable: boolean }> }>;
  }> {
    const doc = await this.getOwnedDocument(userId, documentId);

    if (!doc.activeVersionId) {
      return { document: toDocumentDto(doc), pages: [] };
    }

    const chunks = await DocumentChunkModel.find({
      userId: doc.userId,
      documentId: doc._id,
      documentVersionId: doc.activeVersionId,
      isActiveVersion: true,
    })
      .select('_id chunkIndex pageNumber content metadata')
      .sort({ pageNumber: 1, chunkIndex: 1 })
      .lean();

    const pageMap = new Map<
      number,
      Array<{
        id: string;
        chunkIndex: number;
        content: string;
        sectionTitle?: string;
        hasTable: boolean;
      }>
    >();

    for (const chunk of chunks) {
      const list = pageMap.get(chunk.pageNumber) || [];
      list.push({
        id: chunk._id.toString(),
        chunkIndex: chunk.chunkIndex,
        content: chunk.content,
        sectionTitle: chunk.metadata?.sectionTitle,
        hasTable: Boolean(chunk.metadata?.hasTable),
      });
      pageMap.set(chunk.pageNumber, list);
    }

    const pages = Array.from(pageMap.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([pageNumber, pageChunks]) => ({
        pageNumber,
        chunks: pageChunks,
      }));

    return {
      document: toDocumentDto(doc),
      pages,
    };
  }

  async getDocumentFileStream(
    userId: string,
    documentId: string
  ): Promise<{
    stream: NodeJS.ReadableStream;
    mimeType: string;
    filename: string;
  }> {
    const doc = await this.getOwnedDocument(userId, documentId);
    const stream = await storageProvider.getReadStream(doc.storageKey);
    return {
      stream,
      mimeType: doc.mimeType,
      filename: doc.originalFilename,
    };
  }

  async deleteDocument(
    userId: string,
    documentId: string
  ): Promise<{ deleted: boolean; alreadyDeleted?: boolean }> {
    if (!mongoose.Types.ObjectId.isValid(documentId)) {
      throw new BadRequestError('Invalid document ID');
    }

    const doc = await DocumentModel.findById(documentId);
    if (!doc) {
      // Idempotent delete: already deleted
      return { deleted: true, alreadyDeleted: true };
    }

    if (doc.userId.toString() !== userId) {
      throw new ForbiddenError('You do not have permission to delete this document');
    }

    const versions = await DocumentVersionModel.find({ documentId: doc._id }).select('storageKey');
    const storageKeys = new Set<string>();
    if (doc.storageKey) storageKeys.add(doc.storageKey);
    for (const v of versions) {
      if (v.storageKey) storageKeys.add(v.storageKey);
    }

    // Delete all chunks, embeddings, versions, and document metadata
    await Promise.all([
      DocumentChunkModel.deleteMany({ documentId: doc._id }),
      DocumentVersionModel.deleteMany({ documentId: doc._id }),
      ConversationModel.updateMany(
        { userId: doc.userId, documentIds: doc._id },
        { $pull: { documentIds: doc._id } }
      ),
    ]);

    await DocumentModel.deleteOne({ _id: doc._id, userId: doc.userId });

    // Remove all stored files for this document
    for (const key of storageKeys) {
      await storageProvider.delete(key).catch((err) => {
        logger.warn('Failed to remove file from storage during document deletion', {
          documentId,
          reason: err instanceof Error ? err.message : 'unknown',
        });
      });
    }

    return { deleted: true };
  }
}

export const documentsService = new DocumentsService();
