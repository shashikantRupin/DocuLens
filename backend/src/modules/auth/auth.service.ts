import bcrypt from 'bcryptjs';
import { env } from '../../config/env';
import { signAuthToken } from '../../middleware/auth.middleware';
import { emailService } from '../../services/email/email.service';
import {
  generateNumericOtp,
  generateSecureToken,
  hashToken,
  timingSafeEqualStrings,
} from '../../utils/crypto';
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
  UnauthorizedError,
} from '../../utils/errors';
import { logger } from '../../utils/logger';
import { UserModel } from '../users/user.model';
import {
  ChangePasswordInput,
  ForgotPasswordInput,
  LoginInput,
  RegisterInput,
  ResetPasswordInput,
  VerifyResetOtpInput,
} from './auth.validation';
import { PasswordResetTokenModel } from './passwordResetToken.model';

const BCRYPT_ROUNDS = 12;
const RESET_TOKEN_TTL_MS = 15 * 60 * 1000;
const RESET_OTP_TTL_MS = 2 * 60 * 1000;
const MAX_OTP_ATTEMPTS = 5;
const VERIFY_TOKEN_TTL_MS = 24 * 60 * 60 * 1000;

export interface PublicUserDto {
  id: string;
  name: string;
  email: string;
  isEmailVerified: boolean;
  createdAt: Date;
}

function toPublicUser(user: {
  _id: { toString(): string };
  name: string;
  email: string;
  isEmailVerified: boolean;
  createdAt: Date;
}): PublicUserDto {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    isEmailVerified: user.isEmailVerified,
    createdAt: user.createdAt,
  };
}

export class AuthService {
  async register(input: RegisterInput): Promise<{ user: PublicUserDto; token: string }> {
    const existing = await UserModel.findOne({ email: input.email });
    if (existing) {
      throw new ConflictError('An account with this email already exists');
    }

    const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
    const rawVerifyToken = generateSecureToken(32);
    const verifyTokenHash = hashToken(rawVerifyToken);

    const user = await UserModel.create({
      name: input.name,
      email: input.email,
      passwordHash,
      isEmailVerified: false,
      emailVerificationTokenHash: verifyTokenHash,
      emailVerificationExpiresAt: new Date(Date.now() + VERIFY_TOKEN_TTL_MS),
    });

    const verifyUrl = `${env.FRONTEND_URL}/login?verifyToken=${rawVerifyToken}`;
    try {
      await emailService.sendVerificationEmail(user.email, user.name, verifyUrl);
    } catch (err) {
      // Do not fail registration if email provider is temporarily unavailable
      logger.warn('Verification email could not be sent after registration', {
        userId: user._id.toString(),
        reason: err instanceof Error ? err.message : 'unknown',
      });
    }

    const token = signAuthToken(user._id.toString(), user.email);
    return {
      user: toPublicUser(user),
      token,
    };
  }

  async login(input: LoginInput): Promise<{ user: PublicUserDto; token: string }> {
    const user = await UserModel.findOne({ email: input.email }).select('+passwordHash');
    if (!user) {
      throw new UnauthorizedError('Invalid email or password');
    }

    const valid = await bcrypt.compare(input.password, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedError('Invalid email or password');
    }

    const token = signAuthToken(user._id.toString(), user.email);
    return {
      user: toPublicUser(user),
      token,
    };
  }

  async getMe(userId: string): Promise<PublicUserDto> {
    const user = await UserModel.findById(userId);
    if (!user) {
      throw new NotFoundError('User not found');
    }
    return toPublicUser(user);
  }

  async forgotPassword(
    input: ForgotPasswordInput
  ): Promise<{ message: string; otpExpiresInSeconds: number }> {
    const genericMessage =
      'If an account exists with that email, a 6-digit verification code has been sent.';

    const user = await UserModel.findOne({ email: input.email });
    if (!user) {
      return { message: genericMessage, otpExpiresInSeconds: 120 };
    }

    const now = new Date();
    const activeOtpRecord = await PasswordResetTokenModel.findOne({
      userId: user._id,
      usedAt: null,
      otpExpiresAt: { $gt: now },
    }).sort({ createdAt: -1 });

    if (activeOtpRecord && activeOtpRecord.otpExpiresAt) {
      const remainingSec = Math.max(
        1,
        Math.ceil((activeOtpRecord.otpExpiresAt.getTime() - now.getTime()) / 1000)
      );
      throw new BadRequestError(
        `Please wait ${remainingSec}s before requesting a new verification code.`
      );
    }

    // Invalidate previous active reset tokens for this user
    await PasswordResetTokenModel.updateMany(
      { userId: user._id, usedAt: null },
      { $set: { usedAt: now } }
    );

    const rawToken = generateSecureToken(32);
    const tokenHash = hashToken(rawToken);
    const otp = generateNumericOtp(6);
    const otpHash = hashToken(`${user._id.toString()}:${otp}`);
    const otpExpiresAt = new Date(Date.now() + RESET_OTP_TTL_MS);
    const expiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MS);

    const resetRecord = await PasswordResetTokenModel.create({
      userId: user._id,
      tokenHash,
      otpHash,
      otpExpiresAt,
      otpVerifiedAt: null,
      attempts: 0,
      expiresAt,
      usedAt: null,
    });

    const resetUrl = `${env.FRONTEND_URL}/reset-password?token=${rawToken}`;
    try {
      await emailService.sendPasswordResetEmail(user.email, user.name, resetUrl, otp);
    } catch (err) {
      // Roll back the token so a failed email delivery does not lock the user out for 2 minutes
      await PasswordResetTokenModel.deleteOne({ _id: resetRecord._id }).catch(() => undefined);
      throw err;
    }

    return { message: genericMessage, otpExpiresInSeconds: 120 };
  }

  async verifyResetOtp(
    input: VerifyResetOtpInput
  ): Promise<{ verified: boolean; message: string }> {
    const user = await UserModel.findOne({ email: input.email });
    if (!user) {
      throw new BadRequestError('Invalid or expired verification code');
    }

    const now = new Date();
    const record = await PasswordResetTokenModel.findOne({
      userId: user._id,
      usedAt: null,
    }).sort({ createdAt: -1 });

    if (!record || !record.otpHash || !record.otpExpiresAt) {
      throw new BadRequestError('Invalid or expired verification code');
    }

    if (record.otpExpiresAt <= now) {
      throw new BadRequestError('Verification code has expired. Please request a new code.');
    }

    if (record.attempts >= MAX_OTP_ATTEMPTS) {
      record.usedAt = now;
      await record.save();
      throw new BadRequestError(
        'Too many incorrect attempts. Please request a new verification code.'
      );
    }

    const expectedHash = hashToken(`${user._id.toString()}:${input.otp}`);
    if (!timingSafeEqualStrings(expectedHash, record.otpHash)) {
      record.attempts += 1;
      if (record.attempts >= MAX_OTP_ATTEMPTS) {
        record.usedAt = now;
      }
      await record.save();
      throw new BadRequestError('Invalid verification code');
    }

    record.otpVerifiedAt = now;
    await record.save();

    return {
      verified: true,
      message: 'Verification code confirmed. You can now set a new password.',
    };
  }

  async resetPassword(input: ResetPasswordInput): Promise<{ message: string }> {
    const now = new Date();

    if ('token' in input) {
      const tokenHash = hashToken(input.token);

      const resetRecord = await PasswordResetTokenModel.findOne({
        tokenHash,
        usedAt: null,
        expiresAt: { $gt: now },
      });

      if (!resetRecord) {
        throw new BadRequestError('Password reset token is invalid or has expired');
      }

      const user = await UserModel.findById(resetRecord.userId).select('+passwordHash');
      if (!user) {
        throw new BadRequestError('Password reset token is invalid or has expired');
      }

      user.passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
      await user.save();

      await PasswordResetTokenModel.updateMany(
        { userId: user._id, usedAt: null },
        { $set: { usedAt: now } }
      );

      return { message: 'Your password has been reset successfully. Please log in.' };
    }

    // OTP-based password reset
    const user = await UserModel.findOne({ email: input.email }).select('+passwordHash');
    if (!user) {
      throw new BadRequestError('Invalid or expired verification code');
    }

    const resetRecord = await PasswordResetTokenModel.findOne({
      userId: user._id,
      usedAt: null,
    }).sort({ createdAt: -1 });

    if (!resetRecord || !resetRecord.otpHash || !resetRecord.otpExpiresAt) {
      throw new BadRequestError('Invalid or expired verification code');
    }

    if (resetRecord.attempts >= MAX_OTP_ATTEMPTS) {
      resetRecord.usedAt = now;
      await resetRecord.save();
      throw new BadRequestError(
        'Too many incorrect attempts. Please request a new verification code.'
      );
    }

    const otpValidWindow =
      resetRecord.otpExpiresAt > now ||
      (resetRecord.otpVerifiedAt != null && resetRecord.expiresAt > now);

    if (!otpValidWindow) {
      throw new BadRequestError('Verification code has expired. Please request a new code.');
    }

    const expectedHash = hashToken(`${user._id.toString()}:${input.otp}`);
    if (!timingSafeEqualStrings(expectedHash, resetRecord.otpHash)) {
      resetRecord.attempts += 1;
      if (resetRecord.attempts >= MAX_OTP_ATTEMPTS) {
        resetRecord.usedAt = now;
      }
      await resetRecord.save();
      throw new BadRequestError('Invalid verification code');
    }

    user.passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
    await user.save();

    await PasswordResetTokenModel.updateMany(
      { userId: user._id, usedAt: null },
      { $set: { usedAt: now } }
    );

    return { message: 'Your password has been reset successfully. Please log in.' };
  }

  async changePassword(userId: string, input: ChangePasswordInput): Promise<{ message: string }> {
    const user = await UserModel.findById(userId).select('+passwordHash');
    if (!user) {
      throw new NotFoundError('User not found');
    }

    const valid = await bcrypt.compare(input.currentPassword, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedError('Current password is incorrect');
    }

    if (input.currentPassword === input.newPassword) {
      throw new BadRequestError('New password must be different from your current password');
    }

    user.passwordHash = await bcrypt.hash(input.newPassword, BCRYPT_ROUNDS);
    await user.save();

    return { message: 'Password updated successfully' };
  }

  async verifyEmail(rawToken: string): Promise<{ message: string }> {
    const tokenHash = hashToken(rawToken);
    const user = await UserModel.findOne({
      emailVerificationTokenHash: tokenHash,
      emailVerificationExpiresAt: { $gt: new Date() },
    }).select('+emailVerificationTokenHash +emailVerificationExpiresAt');

    if (!user) {
      throw new BadRequestError('Verification link is invalid or has expired');
    }

    user.isEmailVerified = true;
    user.emailVerificationTokenHash = null;
    user.emailVerificationExpiresAt = null;
    await user.save();

    return { message: 'Email verified successfully' };
  }
}

export const authService = new AuthService();
