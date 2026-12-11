import nodemailer, { Transporter } from 'nodemailer';
import { env } from '../../config/env';
import { ServiceUnavailableError } from '../../utils/errors';
import { logger } from '../../utils/logger';

export interface EmailPayload {
  to: string;
  subject: string;
  html: string;
  text: string;
}

export interface EmailProvider {
  send(payload: EmailPayload): Promise<{ id: string; delivered: boolean }>;
}

function parseFromAddress(): { name: string; email: string } {
  const raw = (env.EMAIL_FROM || env.EMAIL_USER || 'ViralLens <noreply@virallens.local>').trim();
  const match = raw.match(/^(.*?)\s*<([^>]+)>$/);
  if (match) {
    const parsedEmail = match[2].trim();
    const fallbackEmail =
      parsedEmail === 'noreply@virallens.local' && env.EMAIL_USER ? env.EMAIL_USER : parsedEmail;
    return {
      name: match[1].replace(/^["']|["']$/g, '').trim() || 'ViralLens',
      email: fallbackEmail,
    };
  }
  return {
    name: 'ViralLens',
    email: raw,
  };
}

class SmtpEmailProvider implements EmailProvider {
  private transporter: Transporter | null = null;

  private getTransporter(): Transporter | null {
    if (
      !env.EMAIL_USER ||
      !env.EMAIL_PASS ||
      env.EMAIL_USER === 'your-email@gmail.com' ||
      env.EMAIL_PASS === 'your-gmail-app-password'
    ) {
      return null;
    }

    if (!this.transporter) {
      this.transporter = nodemailer.createTransport({
        host: env.EMAIL_HOST,
        port: env.EMAIL_PORT,
        secure: env.EMAIL_PORT === 465,
        connectionTimeout: 10000,
        greetingTimeout: 10000,
        socketTimeout: 15000,
        auth: {
          user: env.EMAIL_USER,
          pass: env.EMAIL_PASS,
        },
      });
    }

    return this.transporter;
  }

  private async sendViaBrevo(payload: EmailPayload): Promise<{ id: string; delivered: boolean }> {
    const sender = parseFromAddress();
    const response = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'api-key': env.BREVO_API_KEY!,
      },
      body: JSON.stringify({
        sender,
        to: [{ email: payload.to }],
        subject: payload.subject,
        htmlContent: payload.html,
        textContent: payload.text,
      }),
    });

    if (!response.ok) {
      const details = await response.text().catch(() => '');
      logger.error('Brevo HTTPS email delivery failed', {
        status: response.status,
        details: details.slice(0, 300),
        to: payload.to,
      });
      throw new ServiceUnavailableError('Failed to send email via Brevo API');
    }

    const data = (await response.json().catch(() => ({}))) as { messageId?: string };
    return { id: data.messageId || 'brevo-sent', delivered: true };
  }

  private async sendViaResend(payload: EmailPayload): Promise<{ id: string; delivered: boolean }> {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
      },
      body: JSON.stringify({
        from: env.EMAIL_FROM || env.EMAIL_USER,
        to: [payload.to],
        subject: payload.subject,
        html: payload.html,
        text: payload.text,
      }),
    });

    if (!response.ok) {
      const details = await response.text().catch(() => '');
      logger.error('Resend HTTPS email delivery failed', {
        status: response.status,
        details: details.slice(0, 300),
        to: payload.to,
      });
      throw new ServiceUnavailableError('Failed to send email via Resend API');
    }

    const data = (await response.json().catch(() => ({}))) as { id?: string };
    return { id: data.id || 'resend-sent', delivered: true };
  }

  async send(payload: EmailPayload): Promise<{ id: string; delivered: boolean }> {
    if (env.BREVO_API_KEY) {
      return this.sendViaBrevo(payload);
    }
    if (env.RESEND_API_KEY) {
      return this.sendViaResend(payload);
    }

    const transporter = this.getTransporter();
    if (!transporter) {
      if (env.NODE_ENV === 'production') {
        throw new ServiceUnavailableError(
          'Email service is not configured. Set BREVO_API_KEY / RESEND_API_KEY (recommended on Render) or EMAIL_USER and EMAIL_PASS.'
        );
      }
      logger.warn('SMTP credentials are not configured; email delivery skipped in non-production', {
        to: payload.to,
        subject: payload.subject,
      });
      return { id: 'dev-not-sent', delivered: false };
    }

    try {
      const info = await transporter.sendMail({
        from: env.EMAIL_FROM || env.EMAIL_USER,
        to: payload.to,
        subject: payload.subject,
        html: payload.html,
        text: payload.text,
      });

      return { id: info.messageId || 'sent', delivered: true };
    } catch (err) {
      const errorCode =
        err && typeof err === 'object' && 'code' in err ? String((err as { code?: unknown }).code) : undefined;
      logger.error('SMTP email delivery failed', {
        errorCode,
        errorMessage: err instanceof Error ? err.message : 'unknown',
        host: env.EMAIL_HOST,
        port: env.EMAIL_PORT,
        to: payload.to,
      });
      throw new ServiceUnavailableError(
        'Failed to send email via SMTP (note: Render free tier blocks SMTP ports 465/587; set BREVO_API_KEY or RESEND_API_KEY for HTTPS email delivery).'
      );
    }
  }
}

export class EmailService {
  constructor(private provider: EmailProvider = new SmtpEmailProvider()) {}

  setProvider(provider: EmailProvider): void {
    this.provider = provider;
  }

  async sendPasswordResetEmail(
    to: string,
    name: string,
    resetUrl: string,
    otp?: string
  ): Promise<void> {
    const safeName = escapeHtml(name);
    const safeUrl = escapeHtml(resetUrl);
    const safeOtp = otp ? escapeHtml(otp) : '';

    await this.provider.send({
      to,
      subject: otp ? 'Reset your ViralLens password — Verification Code' : 'Reset your ViralLens password',
      html: `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 560px; margin: 0 auto; padding: 32px 24px; color: #0f172a; background: #ffffff;">
          <h2 style="margin: 0 0 16px; font-size: 20px; color: #4f46e5;">ViralLens</h2>
          <p style="margin: 0 0 16px; line-height: 1.6;">Hi ${safeName},</p>
          ${
            safeOtp
              ? `<p style="margin: 0 0 16px; line-height: 1.6;">
                  Use the 6-digit verification code below to reset your password. This code expires in <strong>2 minutes</strong> and can only be used once.
                </p>
                <div style="margin: 0 0 24px; padding: 18px 24px; border-radius: 12px; background: #f8fafc; border: 1px solid #e2e8f0; text-align: center;">
                  <span style="font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 32px; font-weight: 700; letter-spacing: 8px; color: #0f172a;">
                    ${safeOtp}
                  </span>
                </div>`
              : `<p style="margin: 0 0 24px; line-height: 1.6;">
                  We received a request to reset your password. Click the button below to choose a new password. This link expires in <strong>15 minutes</strong> and can only be used once.
                </p>`
          }
          <p style="margin: 0 0 24px;">
            <a href="${safeUrl}" style="display: inline-block; background: #4f46e5; color: #ffffff; text-decoration: none; padding: 12px 24px; border-radius: 8px; font-weight: 600;">
              Reset Password
            </a>
          </p>
          <p style="margin: 0 0 12px; font-size: 13px; color: #475569; line-height: 1.5;">
            Or copy and paste this URL into your browser:<br />
            <span style="word-break: break-all;">${safeUrl}</span>
          </p>
          <p style="margin: 24px 0 0; font-size: 13px; color: #64748b;">
            If you did not request a password reset, you can safely ignore this email.
          </p>
        </div>
      `,
      text: otp
        ? `Hi ${name},\n\nYour ViralLens password reset verification code is: ${otp}\nThis code expires in 2 minutes and can only be used once.\n\nAlternatively, reset using this link:\n${resetUrl}\n\nIf you did not request this, you can safely ignore this email.`
        : `Hi ${name},\n\nReset your ViralLens password using this link (expires in 15 minutes, single-use):\n${resetUrl}\n\nIf you did not request this, you can safely ignore this email.`,
    });
  }

  async sendVerificationEmail(to: string, name: string, verifyUrl: string): Promise<void> {
    const safeName = escapeHtml(name);
    const safeUrl = escapeHtml(verifyUrl);

    await this.provider.send({
      to,
      subject: 'Verify your ViralLens email address',
      html: `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 560px; margin: 0 auto; padding: 32px 24px; color: #0f172a;">
          <h2 style="margin: 0 0 16px; font-size: 20px; color: #1d4ed8;">Welcome to ViralLens</h2>
          <p style="margin: 0 0 16px; line-height: 1.6;">Hi ${safeName},</p>
          <p style="margin: 0 0 24px; line-height: 1.6;">
            Please verify your email address to complete your account setup. This link expires in 24 hours.
          </p>
          <p style="margin: 0 0 24px;">
            <a href="${safeUrl}" style="display: inline-block; background: #2563eb; color: #ffffff; text-decoration: none; padding: 12px 24px; border-radius: 8px; font-weight: 600;">
              Verify Email
            </a>
          </p>
          <p style="margin: 0; font-size: 13px; color: #64748b; word-break: break-all;">${safeUrl}</p>
        </div>
      `,
      text: `Hi ${name},\n\nVerify your ViralLens email address:\n${verifyUrl}\n`,
    });
  }
}

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export const emailService = new EmailService();
