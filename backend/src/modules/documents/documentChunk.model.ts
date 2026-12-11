import mongoose, { Document, Model, Schema } from 'mongoose';

export interface IDocumentChunkMetadata {
  documentName: string;
  sectionTitle?: string;
  hasTable: boolean;
  charStart: number;
  charEnd: number;
  tokenEstimate: number;
}

export interface IDocumentChunk extends Document {
  userId: mongoose.Types.ObjectId;
  documentId: mongoose.Types.ObjectId;
  documentVersionId: mongoose.Types.ObjectId;
  versionNumber: number;
  isActiveVersion: boolean;
  chunkIndex: number;
  pageNumber: number;
  content: string;
  embedding: number[];
  metadata: IDocumentChunkMetadata;
  createdAt: Date;
}

const documentChunkSchema = new Schema<IDocumentChunk>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    documentId: {
      type: Schema.Types.ObjectId,
      ref: 'Document',
      required: true,
    },
    documentVersionId: {
      type: Schema.Types.ObjectId,
      ref: 'DocumentVersion',
      required: true,
    },
    versionNumber: {
      type: Number,
      required: true,
    },
    isActiveVersion: {
      type: Boolean,
      required: true,
      default: false,
    },
    chunkIndex: {
      type: Number,
      required: true,
      min: 0,
    },
    pageNumber: {
      type: Number,
      required: true,
      min: 1,
    },
    content: {
      type: String,
      required: true,
    },
    embedding: {
      type: [Number],
      required: true,
    },
    metadata: {
      documentName: { type: String, required: true },
      sectionTitle: { type: String },
      hasTable: { type: Boolean, default: false },
      charStart: { type: Number, required: true },
      charEnd: { type: Number, required: true },
      tokenEstimate: { type: Number, required: true },
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
);

documentChunkSchema.index({ userId: 1, isActiveVersion: 1, documentId: 1 });
documentChunkSchema.index({ documentVersionId: 1, chunkIndex: 1 });
documentChunkSchema.index({ documentId: 1 });

export const DocumentChunkModel: Model<IDocumentChunk> =
  mongoose.models.DocumentChunk ||
  mongoose.model<IDocumentChunk>('DocumentChunk', documentChunkSchema);
