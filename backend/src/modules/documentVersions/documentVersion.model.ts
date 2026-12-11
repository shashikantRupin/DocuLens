import mongoose, { Document, Model, Schema } from 'mongoose';
import { DocumentProcessingStatus } from '../documents/document.model';

export interface IDocumentVersion extends Document {
  documentId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  versionNumber: number;
  originalFilename: string;
  mimeType: string;
  fileSize: number;
  storageKey: string;
  processingStatus: DocumentProcessingStatus;
  processingError: string | null;
  pageCount: number;
  chunkCount: number;
  isActive: boolean;
  activatedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const documentVersionSchema = new Schema<IDocumentVersion>(
  {
    documentId: {
      type: Schema.Types.ObjectId,
      ref: 'Document',
      required: true,
      index: true,
    },
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    versionNumber: {
      type: Number,
      required: true,
      min: 1,
    },
    originalFilename: {
      type: String,
      required: true,
      trim: true,
    },
    mimeType: {
      type: String,
      required: true,
    },
    fileSize: {
      type: Number,
      required: true,
      min: 1,
    },
    storageKey: {
      type: String,
      required: true,
    },
    processingStatus: {
      type: String,
      enum: ['UPLOADED', 'PROCESSING', 'COMPLETED', 'FAILED'],
      default: 'UPLOADED',
    },
    processingError: {
      type: String,
      default: null,
    },
    pageCount: {
      type: Number,
      default: 0,
    },
    chunkCount: {
      type: Number,
      default: 0,
    },
    isActive: {
      type: Boolean,
      default: false,
    },
    activatedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

documentVersionSchema.index({ documentId: 1, versionNumber: -1 }, { unique: true });
documentVersionSchema.index({ userId: 1, documentId: 1, isActive: 1 });

export const DocumentVersionModel: Model<IDocumentVersion> =
  mongoose.models.DocumentVersion ||
  mongoose.model<IDocumentVersion>('DocumentVersion', documentVersionSchema);
