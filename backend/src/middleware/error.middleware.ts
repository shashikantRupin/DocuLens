import { NextFunction, Request, Response } from 'express';
import mongoose from 'mongoose';
import multer from 'multer';
import { AppError, sendError } from '../utils/errors';
import { logger } from '../utils/logger';

export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof AppError) {
    if (!err.isOperational || err.statusCode >= 500) {
      logger.error(err.message, { path: req.path, method: req.method, code: err.code });
    }
    sendError(res, err.statusCode, err.code, err.message, err.details);
    return;
  }

  if (err instanceof multer.MulterError) {
    const message =
      err.code === 'LIMIT_FILE_SIZE'
        ? 'Uploaded file exceeds the maximum allowed file size'
        : err.message;
    sendError(res, 400, 'UPLOAD_ERROR', message);
    return;
  }

  if (err instanceof mongoose.Error.ValidationError) {
    const details = Object.values(err.errors).map((e) => ({
      field: e.path,
      message: e.message,
    }));
    sendError(res, 400, 'VALIDATION_ERROR', 'Database validation failed', details);
    return;
  }

  if (err instanceof mongoose.Error.CastError) {
    sendError(res, 400, 'INVALID_ID', `Invalid identifier for ${err.path}`);
    return;
  }

  if (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    (err as { code?: number }).code === 11000
  ) {
    sendError(res, 409, 'CONFLICT', 'A record with this value already exists');
    return;
  }

  const unexpectedMessage =
    err instanceof Error ? err.message : 'An unexpected error occurred';

  logger.error('Unhandled error', {
    path: req.path,
    method: req.method,
    errorMessage: unexpectedMessage,
  });

  sendError(res, 500, 'INTERNAL_ERROR', 'An unexpected server error occurred');
}
