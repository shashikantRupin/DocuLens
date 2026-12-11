import { connectDatabase, disconnectDatabase } from '../config/db';
import { env } from '../config/env';
import { DocumentModel } from '../modules/documents/document.model';
import { DocumentChunkModel } from '../modules/documents/documentChunk.model';
import { DocumentVersionModel } from '../modules/documentVersions/documentVersion.model';
import { documentChunkingService } from '../services/documentChunking/documentChunking.service';
import { documentParserService } from '../services/documentParser/documentParser.service';
import { embeddingsService } from '../services/embeddings/embeddings.service';
import { storageProvider } from '../services/fileStorage';
import { logger } from '../utils/logger';

/**
 * Re-embeds existing documents & chunks so every active chunk matches env.EMBEDDING_DIMENSIONS (768).
 * Usage: npm run reindex:embeddings
 */
async function regenerateEmbeddings() {
  await connectDatabase();

  try {
    const documents = await DocumentModel.find({}).sort({ createdAt: 1 });
    logger.info('Checking documents for 768-dim Gemini embedding regeneration', {
      totalDocuments: documents.length,
      targetDimensions: env.EMBEDDING_DIMENSIONS,
    });

    let updatedDocs = 0;
    let updatedChunks = 0;

    for (const doc of documents) {
      if (!doc.activeVersionId) {
        // Retry failed/unindexed documents if their stored file still exists
        const version = await DocumentVersionModel.findOne({
          documentId: doc._id,
          versionNumber: doc.latestVersionNumber,
        });
        if (!version || !(await storageProvider.exists(version.storageKey))) {
          continue;
        }

        const buffer = await storageProvider.readBuffer(version.storageKey);
        const parsed = await documentParserService.parse(
          buffer,
          version.mimeType,
          version.originalFilename
        );
        const chunks = documentChunkingService.chunkPages(parsed.pages);
        if (chunks.length === 0) continue;

        const embeddings = await embeddingsService.embedTexts(chunks.map((c) => c.content));
        await DocumentChunkModel.deleteMany({ documentId: doc._id });
        await DocumentChunkModel.insertMany(
          chunks.map((chunk, idx) => ({
            userId: doc.userId,
            documentId: doc._id,
            documentVersionId: version._id,
            versionNumber: version.versionNumber,
            isActiveVersion: true,
            chunkIndex: chunk.chunkIndex,
            pageNumber: chunk.pageNumber,
            content: chunk.content,
            embedding: embeddings[idx],
            metadata: {
              documentName: version.originalFilename,
              sectionTitle: chunk.sectionTitle,
              hasTable: chunk.hasTable,
              charStart: chunk.charStart,
              charEnd: chunk.charEnd,
              tokenEstimate: chunk.tokenEstimate,
            },
          }))
        );

        version.isActive = true;
        version.activatedAt = new Date();
        version.processingStatus = 'COMPLETED';
        version.processingError = null;
        version.pageCount = parsed.pageCount;
        version.chunkCount = chunks.length;
        await version.save();

        doc.activeVersionId = version._id;
        doc.activeVersionNumber = version.versionNumber;
        doc.processingStatus = 'COMPLETED';
        doc.processingError = null;
        doc.pageCount = parsed.pageCount;
        doc.chunkCount = chunks.length;
        await doc.save();

        updatedDocs++;
        updatedChunks += chunks.length;
        continue;
      }

      const chunks = await DocumentChunkModel.find({
        documentId: doc._id,
        documentVersionId: doc.activeVersionId,
        isActiveVersion: true,
      }).sort({ chunkIndex: 1 });

      const needsReindex =
        chunks.length === 0 ||
        chunks.some((c) => c.embedding.length !== env.EMBEDDING_DIMENSIONS);

      if (!needsReindex) {
        continue;
      }

      if (chunks.length > 0) {
        const embeddings = await embeddingsService.embedTexts(chunks.map((c) => c.content));
        for (let i = 0; i < chunks.length; i++) {
          chunks[i].embedding = embeddings[i];
          await chunks[i].save();
        }
        updatedDocs++;
        updatedChunks += chunks.length;
      }
    }

    logger.info('Embedding regeneration completed', {
      updatedDocs,
      updatedChunks,
    });
  } finally {
    await disconnectDatabase();
  }
}

regenerateEmbeddings().catch((err) => {
  logger.error('Failed to regenerate embeddings', {
    reason: err instanceof Error ? err.message : 'unknown',
  });
  process.exit(1);
});
