import { NextFunction, Request, Response } from 'express';
import { UnauthorizedError, sendSuccess } from '../../utils/errors';
import { documentsService } from './documents.service';
import { ListDocumentsQuery } from './documents.validation';

export class DocumentsController {
  async upload(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError();
      const document = await documentsService.uploadDocument(req.user.id, req.file);
      sendSuccess(res, { document }, 201, 'Document uploaded');
    } catch (err) {
      next(err);
    }
  }

  async replace(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError();
      const document = await documentsService.replaceDocument(
        req.user.id,
        req.params.id as string,
        req.file
      );
      sendSuccess(res, { document }, 200, 'Document replaced with new version');
    } catch (err) {
      next(err);
    }
  }

  async list(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError();
      const result = await documentsService.listDocuments(
        req.user.id,
        (req.validatedQuery ?? req.query) as unknown as ListDocumentsQuery
      );
      sendSuccess(res, result);
    } catch (err) {
      next(err);
    }
  }

  async getById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError();
      const document = await documentsService.getDocumentById(
        req.user.id,
        req.params.id as string
      );
      sendSuccess(res, { document });
    } catch (err) {
      next(err);
    }
  }

  async getVersions(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError();
      const versions = await documentsService.getDocumentVersions(
        req.user.id,
        req.params.id as string
      );
      sendSuccess(res, { versions });
    } catch (err) {
      next(err);
    }
  }

  async getPages(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError();
      const result = await documentsService.getDocumentPages(
        req.user.id,
        req.params.id as string
      );
      sendSuccess(res, result);
    } catch (err) {
      next(err);
    }
  }

  async streamFile(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError();
      const { stream, mimeType, filename } = await documentsService.getDocumentFileStream(
        req.user.id,
        req.params.id as string
      );
      res.setHeader('Content-Type', mimeType);
      res.setHeader(
        'Content-Disposition',
        `inline; filename="${encodeURIComponent(filename)}"`
      );
      res.setHeader('X-Content-Type-Options', 'nosniff');
      stream.pipe(res);
    } catch (err) {
      next(err);
    }
  }

  async remove(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError();
      const result = await documentsService.deleteDocument(
        req.user.id,
        req.params.id as string
      );
      sendSuccess(res, result, 200, 'Document deleted successfully');
    } catch (err) {
      next(err);
    }
  }
}

export const documentsController = new DocumentsController();
