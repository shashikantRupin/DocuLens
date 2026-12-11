import { NextFunction, Request, Response } from 'express';
import { UnauthorizedError, sendSuccess } from '../../utils/errors';
import { conversationsService } from './conversations.service';

export class ConversationsController {
  async create(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError();
      const conversation = await conversationsService.create(req.user.id, req.body);
      sendSuccess(res, { conversation }, 201, 'Conversation created');
    } catch (err) {
      next(err);
    }
  }

  async list(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError();
      const query = (req.validatedQuery ?? req.query) as unknown as {
        search?: string;
        page: number;
        limit: number;
      };
      const result = await conversationsService.list(req.user.id, query);
      sendSuccess(res, result);
    } catch (err) {
      next(err);
    }
  }

  async getById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError();
      const result = await conversationsService.getById(req.user.id, req.params.id as string);
      sendSuccess(res, result);
    } catch (err) {
      next(err);
    }
  }

  async update(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError();
      const conversation = await conversationsService.update(
        req.user.id,
        req.params.id as string,
        req.body
      );
      sendSuccess(res, { conversation }, 200, 'Conversation updated');
    } catch (err) {
      next(err);
    }
  }

  async remove(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError();
      const result = await conversationsService.remove(req.user.id, req.params.id as string);
      sendSuccess(res, result, 200, 'Conversation deleted');
    } catch (err) {
      next(err);
    }
  }
}

export const conversationsController = new ConversationsController();
