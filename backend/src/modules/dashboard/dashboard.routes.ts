import { NextFunction, Request, Response, Router } from 'express';
import mongoose from 'mongoose';
import { requireAuth } from '../../middleware/auth.middleware';
import { UnauthorizedError, sendSuccess } from '../../utils/errors';
import { ConversationModel } from '../conversations/conversation.model';
import { DocumentModel } from '../documents/document.model';
import { DocumentChunkModel } from '../documents/documentChunk.model';

const router = Router();

router.use(requireAuth);

router.get('/stats', async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.user) throw new UnauthorizedError();
    const userObjectId = new mongoose.Types.ObjectId(req.user.id);

    const [
      totalDocuments,
      completedDocuments,
      processingDocuments,
      failedDocuments,
      totalChunks,
      totalConversations,
      recentDocuments,
      recentConversations,
    ] = await Promise.all([
      DocumentModel.countDocuments({ userId: userObjectId }),
      DocumentModel.countDocuments({ userId: userObjectId, processingStatus: 'COMPLETED' }),
      DocumentModel.countDocuments({
        userId: userObjectId,
        processingStatus: { $in: ['UPLOADED', 'PROCESSING'] },
      }),
      DocumentModel.countDocuments({ userId: userObjectId, processingStatus: 'FAILED' }),
      DocumentChunkModel.countDocuments({ userId: userObjectId, isActiveVersion: true }),
      ConversationModel.countDocuments({ userId: userObjectId }),
      DocumentModel.find({ userId: userObjectId })
        .sort({ createdAt: -1 })
        .limit(5)
        .lean(),
      ConversationModel.find({ userId: userObjectId })
        .sort({ lastMessageAt: -1 })
        .limit(5)
        .lean(),
    ]);

    sendSuccess(res, {
      stats: {
        totalDocuments,
        completedDocuments,
        processingDocuments,
        failedDocuments,
        totalChunks,
        totalConversations,
      },
      recentDocuments: recentDocuments.map((d) => ({
        id: d._id.toString(),
        originalFilename: d.originalFilename,
        mimeType: d.mimeType,
        fileSize: d.fileSize,
        processingStatus: d.processingStatus,
        activeVersionNumber: d.activeVersionNumber,
        pageCount: d.pageCount,
        chunkCount: d.chunkCount,
        createdAt: d.createdAt,
        updatedAt: d.updatedAt,
      })),
      recentConversations: recentConversations.map((c) => ({
        id: c._id.toString(),
        title: c.title,
        documentIds: c.documentIds.map((id) => id.toString()),
        lastMessageAt: c.lastMessageAt,
        createdAt: c.createdAt,
      })),
    });
  } catch (err) {
    next(err);
  }
});

export default router;
