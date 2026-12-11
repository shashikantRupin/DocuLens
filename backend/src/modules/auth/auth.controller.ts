import { NextFunction, Request, Response } from 'express';
import { clearAuthCookie, setAuthCookie } from '../../middleware/auth.middleware';
import { clearCsrfCookie, setCsrfCookie } from '../../middleware/csrf.middleware';
import { UnauthorizedError, sendSuccess } from '../../utils/errors';
import { authService } from './auth.service';

export class AuthController {
  getCsrfToken(_req: Request, res: Response): void {
    const csrfToken = setCsrfCookie(res);
    sendSuccess(res, { csrfToken });
  }

  async register(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { user, token } = await authService.register(req.body);
      setAuthCookie(res, token);
      const csrfToken = setCsrfCookie(res);
      sendSuccess(res, { user, token, csrfToken }, 201, 'Account created successfully');
    } catch (err) {
      next(err);
    }
  }

  async login(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { user, token } = await authService.login(req.body);
      setAuthCookie(res, token);
      const csrfToken = setCsrfCookie(res);
      sendSuccess(res, { user, token, csrfToken }, 200, 'Logged in successfully');
    } catch (err) {
      next(err);
    }
  }

  logout(_req: Request, res: Response): void {
    clearAuthCookie(res);
    clearCsrfCookie(res);
    sendSuccess(res, { loggedOut: true }, 200, 'Logged out successfully');
  }

  async me(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        throw new UnauthorizedError();
      }
      const user = await authService.getMe(req.user.id);
      const csrfToken = setCsrfCookie(res, req.cookies?.virallens_csrf);
      sendSuccess(res, { user, csrfToken });
    } catch (err) {
      next(err);
    }
  }

  async forgotPassword(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await authService.forgotPassword(req.body);
      sendSuccess(res, result, 200, result.message);
    } catch (err) {
      next(err);
    }
  }

  async verifyResetOtp(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await authService.verifyResetOtp(req.body);
      sendSuccess(res, result, 200, result.message);
    } catch (err) {
      next(err);
    }
  }

  async resetPassword(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await authService.resetPassword(req.body);
      clearAuthCookie(res);
      clearCsrfCookie(res);
      sendSuccess(res, result, 200, result.message);
    } catch (err) {
      next(err);
    }
  }

  async changePassword(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        throw new UnauthorizedError();
      }
      const result = await authService.changePassword(req.user.id, req.body);
      sendSuccess(res, result, 200, result.message);
    } catch (err) {
      next(err);
    }
  }

  async verifyEmail(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await authService.verifyEmail(req.body.token);
      sendSuccess(res, result, 200, result.message);
    } catch (err) {
      next(err);
    }
  }
}

export const authController = new AuthController();
