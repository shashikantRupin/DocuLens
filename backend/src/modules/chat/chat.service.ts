import mongoose from 'mongoose';
import {
  aiRagService,
  ChatHistoryTurn,
  INSUFFICIENT_EVIDENCE_RESPONSE,
} from '../../services/ai/ai.service';
import { embeddingsService } from '../../services/embeddings/embeddings.service';
import { vectorSearchService } from '../../services/vectorSearch/vectorSearch.service';
import {
  ConversationDto,
  conversationsService,
  MessageDto,
  toConversationDto,
  toMessageDto,
} from '../conversations/conversations.service';
import { ConversationModel, IConversation } from '../conversations/conversation.model';
import { DocumentModel } from '../documents/document.model';
import { MessageModel } from '../messages/message.model';
import { ChatRequestInput } from './chat.validation';

function deriveConversationTitle(question: string): string {
  const clean = question.replace(/\s+/g, ' ').trim();
  if (clean.length <= 60) return clean;
  return `${clean.slice(0, 57).trim()}...`;
}

export class ChatService {
  async askQuestion(
    userId: string,
    input: ChatRequestInput
  ): Promise<{
    conversation: ConversationDto;
    userMessage: MessageDto;
    assistantMessage: MessageDto;
  }> {
    let conversation: IConversation;
    let isNewConversation = false;

    if (input.conversationId) {
      conversation = await conversationsService.getOwnedConversation(userId, input.conversationId);
    } else {
      const verifiedDocIds = await conversationsService.verifyOwnedDocumentIds(
        userId,
        input.documentIds
      );
      conversation = await ConversationModel.create({
        userId: new mongoose.Types.ObjectId(userId),
        title: deriveConversationTitle(input.question),
        documentIds: verifiedDocIds,
        lastMessageAt: new Date(),
      });
      isNewConversation = true;
    }

    // Determine which owned, completed documents are in scope for retrieval
    let scopedDocumentIds: string[] = [];
    if (input.documentIds !== undefined) {
      const verified = await conversationsService.verifyOwnedDocumentIds(
        userId,
        input.documentIds
      );
      scopedDocumentIds = verified.map((id) => id.toString());
      if (!isNewConversation) {
        conversation.documentIds = verified;
      }
    } else if (conversation.documentIds.length > 0) {
      scopedDocumentIds = conversation.documentIds.map((id) => id.toString());
    }

    const activeDocsFilter: Record<string, unknown> = {
      userId: new mongoose.Types.ObjectId(userId),
      processingStatus: 'COMPLETED',
      activeVersionId: { $ne: null },
    };

    if (scopedDocumentIds.length > 0) {
      activeDocsFilter._id = {
        $in: scopedDocumentIds.map((id) => new mongoose.Types.ObjectId(id)),
      };
    }

    const eligibleDocs = await DocumentModel.find(activeDocsFilter).select('_id').lean();
    const eligibleDocIds = eligibleDocs.map((d) => d._id.toString());

    // Fetch recent history prior to saving the new user turn
    const recentMessages = await MessageModel.find({
      conversationId: conversation._id,
      userId: new mongoose.Types.ObjectId(userId),
    })
      .sort({ createdAt: -1 })
      .limit(6)
      .lean();

    const history: ChatHistoryTurn[] = recentMessages.reverse().map((m) => ({
      role: m.role,
      content: m.content,
    }));

    const userMessage = await MessageModel.create({
      conversationId: conversation._id,
      userId: new mongoose.Types.ObjectId(userId),
      role: 'user',
      content: input.question,
      citations: [],
      insufficientEvidence: false,
    });

    if (eligibleDocIds.length === 0) {
      const assistantMessage = await MessageModel.create({
        conversationId: conversation._id,
        userId: new mongoose.Types.ObjectId(userId),
        role: 'assistant',
        content: INSUFFICIENT_EVIDENCE_RESPONSE,
        citations: [],
        insufficientEvidence: true,
      });

      conversation.lastMessageAt = new Date();
      await conversation.save();

      return {
        conversation: toConversationDto(conversation),
        userMessage: toMessageDto(userMessage),
        assistantMessage: toMessageDto(assistantMessage),
      };
    }

    const standaloneQuery = await aiRagService.contextualizeQuery(input.question, history);
    const queryVector = await embeddingsService.embedQuery(standaloneQuery);

    const retrievedChunks = await vectorSearchService.search({
      userId,
      queryVector,
      documentIds: eligibleDocIds,
    });

    const ragResult = await aiRagService.generateGroundedAnswer({
      question: input.question,
      chunks: retrievedChunks,
      history,
    });

    const assistantMessage = await MessageModel.create({
      conversationId: conversation._id,
      userId: new mongoose.Types.ObjectId(userId),
      role: 'assistant',
      content: ragResult.answer,
      citations: ragResult.citations.map((c) => ({
        index: c.index,
        documentId: new mongoose.Types.ObjectId(c.documentId),
        documentVersionId: new mongoose.Types.ObjectId(c.documentVersionId),
        documentName: c.documentName,
        pageNumber: c.pageNumber,
        chunkId: new mongoose.Types.ObjectId(c.chunkId),
        chunkIndex: c.chunkIndex,
        snippet: c.snippet,
        score: c.score,
      })),
      insufficientEvidence: ragResult.insufficientEvidence,
    });

    conversation.lastMessageAt = new Date();
    await conversation.save();

    return {
      conversation: toConversationDto(conversation),
      userMessage: toMessageDto(userMessage),
      assistantMessage: toMessageDto(assistantMessage),
    };
  }
}

export const chatService = new ChatService();
