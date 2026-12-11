import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.middleware';
import { authLimiter } from '../../middleware/rateLimit.middleware';
import { validate } from '../../middleware/validate.middleware';
import { authController } from './auth.controller';
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  verifyEmailSchema,
  verifyResetOtpSchema,
} from './auth.validation';

const router = Router();

router.get('/csrf', authController.getCsrfToken.bind(authController));
router.post(
  '/register',
  authLimiter,
  validate({ body: registerSchema }),
  authController.register.bind(authController)
);
router.post(
  '/login',
  authLimiter,
  validate({ body: loginSchema }),
  authController.login.bind(authController)
);
router.post('/logout', authController.logout.bind(authController));
router.get('/me', requireAuth, authController.me.bind(authController));
router.post(
  '/forgot-password',
  authLimiter,
  validate({ body: forgotPasswordSchema }),
  authController.forgotPassword.bind(authController)
);
router.post(
  '/verify-reset-otp',
  authLimiter,
  validate({ body: verifyResetOtpSchema }),
  authController.verifyResetOtp.bind(authController)
);
router.post(
  '/reset-password',
  authLimiter,
  validate({ body: resetPasswordSchema }),
  authController.resetPassword.bind(authController)
);
router.post(
  '/change-password',
  requireAuth,
  validate({ body: changePasswordSchema }),
  authController.changePassword.bind(authController)
);
router.post(
  '/verify-email',
  authLimiter,
  validate({ body: verifyEmailSchema }),
  authController.verifyEmail.bind(authController)
);

export default router;
