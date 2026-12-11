import { NextFunction, Request, Response } from 'express';
import { ZodType } from 'zod';
import { ValidationError } from '../utils/errors';

declare global {
  namespace Express {
    interface Request {
      validatedQuery?: Record<string, unknown>;
    }
  }
}

interface ValidationSchemas {
  body?: ZodType;
  query?: ZodType;
  params?: ZodType;
}

export function validate(schemas: ValidationSchemas) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      if (schemas.body) {
        const parsed = schemas.body.safeParse(req.body);
        if (!parsed.success) {
          throw new ValidationError(
            parsed.error.issues[0]?.message || 'Invalid request body',
            parsed.error.issues.map((issue) => ({
              field: issue.path.join('.'),
              message: issue.message,
            }))
          );
        }
        req.body = parsed.data;
      }

      if (schemas.query) {
        const parsed = schemas.query.safeParse(req.query);
        if (!parsed.success) {
          throw new ValidationError(
            parsed.error.issues[0]?.message || 'Invalid query parameters',
            parsed.error.issues.map((issue) => ({
              field: issue.path.join('.'),
              message: issue.message,
            }))
          );
        }
        // Express 5 defines req.query as a read-only getter, so store validated query separately
        req.validatedQuery = parsed.data as Record<string, unknown>;
      }

      if (schemas.params) {
        const parsed = schemas.params.safeParse(req.params);
        if (!parsed.success) {
          throw new ValidationError(
            parsed.error.issues[0]?.message || 'Invalid route parameters',
            parsed.error.issues.map((issue) => ({
              field: issue.path.join('.'),
              message: issue.message,
            }))
          );
        }
        req.params = parsed.data as Request['params'];
      }

      next();
    } catch (err) {
      next(err);
    }
  };
}
