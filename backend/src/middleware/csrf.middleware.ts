import { NextFunction, Request, Response } from 'express';
import { env, isAllowedOrigin } from '../config/env';
import { generateSecureToken, timingSafeEqualStrings } from '../utils/crypto';
import { ForbiddenError } from '../utils/errors';
import { AUTH_COOKIE_NAME } from './auth.middleware';

export const CSRF_COOKIE_NAME = 'virallens_csrf';
export const CSRF_HEADER_NAME = 'x-csrf-token';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

export function setCsrfCookie(res: Response, existingToken?: string): string {
  const token = existingToken || generateSecureToken(24);
  res.cookie(CSRF_COOKIE_NAME, token, {
    httpOnly: false,
    secure: env.NODE_ENV === 'production',
    sameSite: env.NODE_ENV === 'production' ? 'none' : 'lax',
    path: '/',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    ...(env.COOKIE_DOMAIN ? { domain: env.COOKIE_DOMAIN } : {}),
  });
  return token;
}

export function clearCsrfCookie(res: Response): void {
  res.clearCookie(CSRF_COOKIE_NAME, {
    httpOnly: false,
    secure: env.NODE_ENV === 'production',
    sameSite: env.NODE_ENV === 'production' ? 'none' : 'lax',
    path: '/',
    ...(env.COOKIE_DOMAIN ? { domain: env.COOKIE_DOMAIN } : {}),
  });
}

export function csrfProtection(req: Request, _res: Response, next: NextFunction): void {
  if (SAFE_METHODS.has(req.method.toUpperCase())) {
    next();
    return;
  }

  // Bearer-authenticated requests cannot be forged via ambient browser cookies,
  // so skip double-submit CSRF validation when an Authorization Bearer header is sent.
  const hasAuthCookie = Boolean(req.cookies?.[AUTH_COOKIE_NAME]);
  const hasBearerHeader = Boolean(req.headers.authorization?.startsWith('Bearer '));

  if (hasBearerHeader) {
    next();
    return;
  }

  if (hasAuthCookie) {
    const origin = req.headers.origin?.replace(/\/+$/, '');
    if (origin && !isAllowedOrigin(origin)) {
      next(new ForbiddenError('Invalid request origin'));
      return;
    }

    const cookieToken = req.cookies?.[CSRF_COOKIE_NAME];
    const headerToken = req.headers[CSRF_HEADER_NAME];

    if (
      typeof cookieToken !== 'string' ||
      typeof headerToken !== 'string' ||
      !cookieToken ||
      !headerToken ||
      !timingSafeEqualStrings(cookieToken, headerToken)
    ) {
      next(new ForbiddenError('Invalid or missing CSRF token'));
      return;
    }
  }

  next();
}
