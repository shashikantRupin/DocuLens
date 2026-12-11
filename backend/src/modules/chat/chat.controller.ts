import { NextFunction, Request, Response } from 'express';
import { UnauthorizedError, sendSuccess } from '../../utils/errors';
import { chatService } from './chat.service';

export class ChatController {
  async ask(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError();
      const result = await chatService.askQuestion(req.user.id, req.body);
      sendSuccess(res, result, 200);
    } catch (err) {
      next(err);
    }
  }
}

export const chatController = new ChatController();
