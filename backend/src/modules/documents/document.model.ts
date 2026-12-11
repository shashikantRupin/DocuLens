import mongoose, { Document, Model, Schema } from 'mongoose';

export type DocumentProcessingStatus = 'UPLOADED' | 'PROCESSING' | 'COMPLETED' | 'FAILED';

export interface IDocument extends Document {
  userId: mongoose.Types.ObjectId;
  originalFilename: string;
  mimeType: string;
  fileSize: number;
  storageKey: string;
  activeVersionId: mongoose.Types.ObjectId | null;
  activeVersionNumber: number;
  latestVersionNumber: number;
  processingStatus: DocumentProcessingStatus;
  processingError: string | null;
  pageCount: number;
  chunkCount: number;
  createdAt: Date;
  updatedAt: Date;
}

const documentSchema = new Schema<IDocument>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    originalFilename: {
      type: String,
      required: true,
      trim: true,
      maxlength: 255,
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
    activeVersionId: {
      type: Schema.Types.ObjectId,
      ref: 'DocumentVersion',
      default: null,
    },
    activeVersionNumber: {
      type: Number,
      default: 0,
    },
    latestVersionNumber: {
      type: Number,
      default: 1,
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
  },
  {
    timestamps: true,
  }
);

documentSchema.index({ userId: 1, createdAt: -1 });
documentSchema.index({ userId: 1, processingStatus: 1 });

export const DocumentModel: Model<IDocument> =
  mongoose.models.Document || mongoose.model<IDocument>('Document', documentSchema);
