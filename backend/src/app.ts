import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { Request, Response } from 'express';
import helmet from 'helmet';
import { getAllowedOrigins, isAllowedOrigin } from './config/env';
import { csrfProtection } from './middleware/csrf.middleware';
import { errorHandler } from './middleware/error.middleware';
import { generalApiLimiter } from './middleware/rateLimit.middleware';
import authRoutes from './modules/auth/auth.routes';
import chatRoutes from './modules/chat/chat.routes';
import conversationsRoutes from './modules/conversations/conversations.routes';
import dashboardRoutes from './modules/dashboard/dashboard.routes';
import documentsRoutes from './modules/documents/documents.routes';
import { sendError, sendSuccess } from './utils/errors';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);

  const allowedOrigins = getAllowedOrigins();

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          frameAncestors: ["'self'", ...allowedOrigins],
        },
      },
      frameguard: false,
    })
  );

  app.use(
    cors({
      origin(origin, callback) {
        if (isAllowedOrigin(origin)) {
          callback(null, true);
        } else {
          callback(null, false);
        }
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-CSRF-Token'],
    })
  );

  app.use(cookieParser());
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));

  app.use('/api', generalApiLimiter);
  app.use('/api', csrfProtection);

  app.get('/api/health', (_req: Request, res: Response) => {
    sendSuccess(res, {
      status: 'ok',
      service: 'virallens-api',
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/documents', documentsRoutes);
  app.use('/api/chat', chatRoutes);
  app.use('/api/conversations', conversationsRoutes);
  app.use('/api/dashboard', dashboardRoutes);

  app.use((_req: Request, res: Response) => {
    sendError(res, 404, 'NOT_FOUND', 'API endpoint not found');
  });

  app.use(errorHandler);

  return app;
}
