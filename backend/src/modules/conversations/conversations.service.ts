import mongoose from 'mongoose';
import { BadRequestError, ForbiddenError, NotFoundError } from '../../utils/errors';
import { DocumentModel } from '../documents/document.model';
import { IMessage, MessageModel } from '../messages/message.model';
import { ConversationModel, IConversation } from './conversation.model';

export interface ConversationDto {
  id: string;
  userId: string;
  title: string;
  documentIds: string[];
  lastMessageAt: Date;
  createdAt: Date;
  updatedAt: Date;
  messageCount?: number;
  lastMessagePreview?: string;
}

export interface MessageDto {
  id: string;
  conversationId: string;
  role: 'user' | 'assistant';
  content: string;
  citations: Array<{
    index: number;
    documentId: string;
    documentVersionId: string;
    documentName: string;
    pageNumber: number;
    chunkId: string;
    chunkIndex: number;
    snippet: string;
    score: number;
  }>;
  insufficientEvidence: boolean;
  createdAt: Date;
}

export function toConversationDto(
  conv: IConversation,
  extra?: { messageCount?: number; lastMessagePreview?: string }
): ConversationDto {
  return {
    id: conv._id.toString(),
    userId: conv.userId.toString(),
    title: conv.title,
    documentIds: conv.documentIds.map((d) => d.toString()),
    lastMessageAt: conv.lastMessageAt,
    createdAt: conv.createdAt,
    updatedAt: conv.updatedAt,
    ...(extra?.messageCount !== undefined ? { messageCount: extra.messageCount } : {}),
    ...(extra?.lastMessagePreview !== undefined
      ? { lastMessagePreview: extra.lastMessagePreview }
      : {}),
  };
}

export function toMessageDto(msg: IMessage): MessageDto {
  return {
    id: msg._id.toString(),
    conversationId: msg.conversationId.toString(),
    role: msg.role,
    content: msg.content,
    citations: msg.citations.map((c) => ({
      index: c.index,
      documentId: c.documentId.toString(),
      documentVersionId: c.documentVersionId.toString(),
      documentName: c.documentName,
      pageNumber: c.pageNumber,
      chunkId: c.chunkId.toString(),
      chunkIndex: c.chunkIndex,
      snippet: c.snippet,
      score: c.score,
    })),
    insufficientEvidence: msg.insufficientEvidence,
    createdAt: msg.createdAt,
  };
}

export class ConversationsService {
  async getOwnedConversation(userId: string, conversationId: string): Promise<IConversation> {
    if (!mongoose.Types.ObjectId.isValid(conversationId)) {
      throw new BadRequestError('Invalid conversation ID');
    }

    const conv = await ConversationModel.findById(conversationId);
    if (!conv) {
      throw new NotFoundError('Conversation not found');
    }
    if (conv.userId.toString() !== userId) {
      throw new ForbiddenError('You do not have permission to access this conversation');
    }
    return conv;
  }

  async verifyOwnedDocumentIds(userId: string, documentIds?: string[]): Promise<mongoose.Types.ObjectId[]> {
    if (!documentIds || documentIds.length === 0) return [];
    const uniqueIds = Array.from(new Set(documentIds));
    const objectIds = uniqueIds.map((id) => new mongoose.Types.ObjectId(id));

    const ownedCount = await DocumentModel.countDocuments({
      _id: { $in: objectIds },
      userId: new mongoose.Types.ObjectId(userId),
    });

    if (ownedCount !== uniqueIds.length) {
      throw new ForbiddenError('One or more selected documents do not belong to you or do not exist');
    }

    return objectIds;
  }

  async create(
    userId: string,
    input: { title?: string; documentIds?: string[] }
  ): Promise<ConversationDto> {
    const verifiedDocIds = await this.verifyOwnedDocumentIds(userId, input.documentIds);
    const conv = await ConversationModel.create({
      userId: new mongoose.Types.ObjectId(userId),
      title: input.title?.trim() || 'New Chat',
      documentIds: verifiedDocIds,
      lastMessageAt: new Date(),
    });
    return toConversationDto(conv, { messageCount: 0 });
  }

  async list(
    userId: string,
    query: { search?: string; page: number; limit: number }
  ): Promise<{
    conversations: ConversationDto[];
    pagination: { page: number; limit: number; total: number; totalPages: number };
  }> {
    const filter: Record<string, unknown> = {
      userId: new mongoose.Types.ObjectId(userId),
    };

    if (query.search) {
      const escaped = query.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.title = { $regex: escaped, $options: 'i' };
    }

    const skip = (query.page - 1) * query.limit;
    const [convs, total] = await Promise.all([
      ConversationModel.find(filter).sort({ lastMessageAt: -1 }).skip(skip).limit(query.limit),
      ConversationModel.countDocuments(filter),
    ]);

    const convIds = convs.map((c) => c._id);
    const messageStats = convIds.length
      ? await MessageModel.aggregate<{
          _id: mongoose.Types.ObjectId;
          count: number;
          lastContent: string;
        }>([
          { $match: { conversationId: { $in: convIds } } },
          { $sort: { createdAt: 1 } },
          {
            $group: {
              _id: '$conversationId',
              count: { $sum: 1 },
              lastContent: { $last: '$content' },
            },
          },
        ])
      : [];

    const statsMap = new Map(
      messageStats.map((s) => [
        s._id.toString(),
        { count: s.count, preview: s.lastContent.slice(0, 120) },
      ])
    );

    return {
      conversations: convs.map((c) => {
        const stat = statsMap.get(c._id.toString());
        return toConversationDto(c, {
          messageCount: stat?.count ?? 0,
          lastMessagePreview: stat?.preview ?? '',
        });
      }),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  }

  async getById(
    userId: string,
    conversationId: string
  ): Promise<{ conversation: ConversationDto; messages: MessageDto[] }> {
    const conv = await this.getOwnedConversation(userId, conversationId);
    const messages = await MessageModel.find({
      conversationId: conv._id,
      userId: conv.userId,
    }).sort({ createdAt: 1 });

    return {
      conversation: toConversationDto(conv, { messageCount: messages.length }),
      messages: messages.map(toMessageDto),
    };
  }

  async update(
    userId: string,
    conversationId: string,
    input: { title?: string; documentIds?: string[] }
  ): Promise<ConversationDto> {
    const conv = await this.getOwnedConversation(userId, conversationId);

    if (input.title !== undefined) {
      conv.title = input.title.trim();
    }

    if (input.documentIds !== undefined) {
      conv.documentIds = await this.verifyOwnedDocumentIds(userId, input.documentIds);
    }

    await conv.save();
    return toConversationDto(conv);
  }

  async remove(userId: string, conversationId: string): Promise<{ deleted: boolean }> {
    if (!mongoose.Types.ObjectId.isValid(conversationId)) {
      throw new BadRequestError('Invalid conversation ID');
    }

    const conv = await ConversationModel.findById(conversationId);
    if (!conv) {
      return { deleted: true };
    }

    if (conv.userId.toString() !== userId) {
      throw new ForbiddenError('You do not have permission to delete this conversation');
    }

    await Promise.all([
      MessageModel.deleteMany({ conversationId: conv._id, userId: conv.userId }),
      ConversationModel.deleteOne({ _id: conv._id, userId: conv.userId }),
    ]);

    return { deleted: true };
  }
}

export const conversationsService = new ConversationsService();
