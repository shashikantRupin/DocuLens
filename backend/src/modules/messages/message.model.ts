import mongoose, { Document, Model, Schema } from 'mongoose';

export interface IMessageCitation {
  index: number;
  documentId: mongoose.Types.ObjectId;
  documentVersionId: mongoose.Types.ObjectId;
  documentName: string;
  pageNumber: number;
  chunkId: mongoose.Types.ObjectId;
  chunkIndex: number;
  snippet: string;
  score: number;
}

export interface IMessage extends Document {
  conversationId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  role: 'user' | 'assistant';
  content: string;
  citations: IMessageCitation[];
  insufficientEvidence: boolean;
  createdAt: Date;
}

const citationSchema = new Schema<IMessageCitation>(
  {
    index: { type: Number, required: true },
    documentId: { type: Schema.Types.ObjectId, ref: 'Document', required: true },
    documentVersionId: { type: Schema.Types.ObjectId, ref: 'DocumentVersion', required: true },
    documentName: { type: String, required: true },
    pageNumber: { type: Number, required: true },
    chunkId: { type: Schema.Types.ObjectId, ref: 'DocumentChunk', required: true },
    chunkIndex: { type: Number, required: true },
    snippet: { type: String, required: true },
    score: { type: Number, required: true },
  },
  { _id: false }
);

const messageSchema = new Schema<IMessage>(
  {
    conversationId: {
      type: Schema.Types.ObjectId,
      ref: 'Conversation',
      required: true,
      index: true,
    },
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    role: {
      type: String,
      enum: ['user', 'assistant'],
      required: true,
    },
    content: {
      type: String,
      required: true,
    },
    citations: {
      type: [citationSchema],
      default: [],
    },
    insufficientEvidence: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
);

messageSchema.index({ conversationId: 1, createdAt: 1 });
messageSchema.index({ userId: 1, conversationId: 1 });

export const MessageModel: Model<IMessage> =
  mongoose.models.Message || mongoose.model<IMessage>('Message', messageSchema);
