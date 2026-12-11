import bcrypt from 'bcryptjs';
import { env } from '../../config/env';
import { signAuthToken } from '../../middleware/auth.middleware';
import { emailService } from '../../services/email/email.service';
import { generateSecureToken, hashToken } from '../../utils/crypto';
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
} from './auth.validation';
import { PasswordResetTokenModel } from './passwordResetToken.model';

const BCRYPT_ROUNDS = 12;
const RESET_TOKEN_TTL_MS = 15 * 60 * 1000;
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

  async forgotPassword(input: ForgotPasswordInput): Promise<{ message: string }> {
    const genericMessage =
      'If an account exists with that email, a password reset link has been sent.';

    const user = await UserModel.findOne({ email: input.email });
    if (!user) {
      return { message: genericMessage };
    }

    // Invalidate previous active reset tokens for this user
    await PasswordResetTokenModel.updateMany(
      { userId: user._id, usedAt: null },
      { $set: { usedAt: new Date() } }
    );

    const rawToken = generateSecureToken(32);
    const tokenHash = hashToken(rawToken);
    const expiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MS);

    await PasswordResetTokenModel.create({
      userId: user._id,
      tokenHash,
      expiresAt,
      usedAt: null,
    });

    const resetUrl = `${env.FRONTEND_URL}/reset-password?token=${rawToken}`;
    await emailService.sendPasswordResetEmail(user.email, user.name, resetUrl);

    return { message: genericMessage };
  }

  async resetPassword(input: ResetPasswordInput): Promise<{ message: string }> {
    const tokenHash = hashToken(input.token);
    const now = new Date();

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

    const newPasswordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
    user.passwordHash = newPasswordHash;
    await user.save();

    // Mark this token and any remaining unused tokens for this user as used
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
