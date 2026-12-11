'use client';

import React, { useEffect, useRef, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  ArrowLeft,
  CheckCircle2,
  Circle,
  Clock,
  KeyRound,
  Loader2,
  MailCheck,
  RefreshCw,
} from 'lucide-react';
import Link from 'next/link';
import { useForm, useWatch } from 'react-hook-form';
import { toast } from 'sonner';
import { AuthSplitLayout } from '@/components/layout/AuthSplitLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PasswordInput } from '@/components/ui/password-input';
import {
  forgotPasswordFormSchema,
  ForgotPasswordFormValues,
  resetPasswordFormSchema,
  ResetPasswordFormValues,
} from '@/features/auth/authSchemas';
import { ApiClientError, apiFetch } from '@/lib/api';

type Step = 'email' | 'otp' | 'password' | 'done';

const OTP_DURATION_SECONDS = 120;

function formatTimer(totalSeconds: number): string {
  const clamped = Math.max(0, totalSeconds);
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function ForgotPasswordPage() {
  const [step, setStep] = useState<Step>('email');
  const [targetEmail, setTargetEmail] = useState('');
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);

  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [verifiedOtp, setVerifiedOtp] = useState('');
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [resending, setResending] = useState(false);
  const [timerKey, setTimerKey] = useState(0);
  const [otpDuration, setOtpDuration] = useState<number>(OTP_DURATION_SECONDS);
  const [secondsLeft, setSecondsLeft] = useState<number>(OTP_DURATION_SECONDS);
  const otpRefs = useRef<Array<HTMLInputElement | null>>([]);

  const emailForm = useForm<ForgotPasswordFormValues>({
    resolver: zodResolver(forgotPasswordFormSchema),
  });

  const passwordForm = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordFormSchema),
  });

  const passwordValue = useWatch({ control: passwordForm.control, name: 'password' }) || '';
  const passwordChecks = [
    { label: 'At least 8 characters', ok: passwordValue.length >= 8 },
    {
      label: 'Uppercase & lowercase letters',
      ok: /[a-z]/.test(passwordValue) && /[A-Z]/.test(passwordValue),
    },
    {
      label: 'Number & special character',
      ok: /[0-9]/.test(passwordValue) && /[^A-Za-z0-9]/.test(passwordValue),
    },
  ];

  useEffect(() => {
    if (step !== 'otp' || timerKey === 0) return;

    const deadline = Date.now() + otpDuration * 1000;
    const interval = setInterval(() => {
      const remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setSecondsLeft(remaining);
    }, 1000);
    return () => clearInterval(interval);
  }, [step, timerKey, otpDuration]);

  const onSubmitEmail = async (values: ForgotPasswordFormValues) => {
    setServerError(null);
    try {
      const res = await apiFetch<{ message: string; otpExpiresInSeconds?: number }>(
        '/auth/forgot-password',
        {
          method: 'POST',
          body: JSON.stringify(values),
        }
      );
      const cleanEmail = values.email.trim().toLowerCase();
      const duration = res.data.otpExpiresInSeconds || OTP_DURATION_SECONDS;
      setTargetEmail(cleanEmail);
      setInfoMessage(res.data.message);
      setOtpDigits(['', '', '', '', '', '']);
      setOtpDuration(duration);
      setSecondsLeft(duration);
      setTimerKey((k) => k + 1);
      setStep('otp');
      toast.success('Verification code sent to your email');
    } catch (err) {
      setServerError(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to process request. Please try again.'
      );
    }
  };

  const handleOtpChange = (index: number, rawValue: string) => {
    const cleaned = rawValue.replace(/\D/g, '');
    if (!cleaned) {
      setOtpDigits((prev) => {
        const next = [...prev];
        next[index] = '';
        return next;
      });
      return;
    }

    if (cleaned.length > 1) {
      const chars = cleaned.slice(0, 6).split('');
      setOtpDigits((prev) => {
        const next = [...prev];
        for (let i = 0; i < 6; i++) {
          next[i] = chars[i] ?? '';
        }
        return next;
      });
      const focusIdx = Math.min(chars.length, 5);
      otpRefs.current[focusIdx]?.focus();
      return;
    }

    setOtpDigits((prev) => {
      const next = [...prev];
      next[index] = cleaned;
      return next;
    });

    if (index < 5) {
      otpRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowLeft' && index > 0) {
      e.preventDefault();
      otpRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < 5) {
      e.preventDefault();
      otpRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    e.preventDefault();
    const chars = pasted.split('');
    setOtpDigits([
      chars[0] ?? '',
      chars[1] ?? '',
      chars[2] ?? '',
      chars[3] ?? '',
      chars[4] ?? '',
      chars[5] ?? '',
    ]);
    const focusIdx = Math.min(chars.length - 1, 5);
    otpRefs.current[Math.max(0, focusIdx)]?.focus();
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = otpDigits.join('');
    if (code.length !== 6) {
      setServerError('Please enter the complete 6-digit verification code.');
      return;
    }
    if (secondsLeft <= 0) {
      setServerError('This verification code has expired. Please click Resend Code.');
      return;
    }

    setServerError(null);
    setVerifyingOtp(true);
    try {
      await apiFetch<{ verified: boolean; message: string }>('/auth/verify-reset-otp', {
        method: 'POST',
        body: JSON.stringify({ email: targetEmail, otp: code }),
      });
      setVerifiedOtp(code);
      setStep('password');
      toast.success('Code verified! Choose your new password.');
    } catch (err) {
      setServerError(
        err instanceof ApiClientError ? err.message : 'Invalid or expired verification code.'
      );
    } finally {
      setVerifyingOtp(false);
    }
  };

  const handleResendOtp = async () => {
    if (secondsLeft > 0 || resending || !targetEmail) return;
    setServerError(null);
    setResending(true);
    try {
      const res = await apiFetch<{ message: string; otpExpiresInSeconds?: number }>(
        '/auth/forgot-password',
        {
          method: 'POST',
          body: JSON.stringify({ email: targetEmail }),
        }
      );
      const duration = res.data.otpExpiresInSeconds || OTP_DURATION_SECONDS;
      setInfoMessage(res.data.message);
      setOtpDigits(['', '', '', '', '', '']);
      setOtpDuration(duration);
      setSecondsLeft(duration);
      setTimerKey((k) => k + 1);
      toast.success('New 6-digit code sent to your email');
      setTimeout(() => otpRefs.current[0]?.focus(), 50);
    } catch (err) {
      setServerError(
        err instanceof ApiClientError ? err.message : 'Unable to resend verification code.'
      );
    } finally {
      setResending(false);
    }
  };

  const onSubmitNewPassword = async (values: ResetPasswordFormValues) => {
    setServerError(null);
    try {
      const res = await apiFetch<{ message: string }>('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({
          email: targetEmail,
          otp: verifiedOtp,
          password: values.password,
        }),
      });
      setInfoMessage(res.data.message);
      setStep('done');
      toast.success('Password reset successfully');
    } catch (err) {
      setServerError(
        err instanceof ApiClientError ? err.message : 'Unable to reset password. Please try again.'
      );
    }
  };

  const otpComplete = otpDigits.every((d) => d.length === 1);
  const progressPct = Math.round((secondsLeft / OTP_DURATION_SECONDS) * 100);

  return (
    <AuthSplitLayout
      title={
        step === 'email'
          ? 'Forgot password'
          : step === 'otp'
          ? 'Verify your email'
          : step === 'password'
          ? 'Create new password'
          : 'Password updated'
      }
      subtitle={
        step === 'email'
          ? 'Enter your account email to receive a 6-digit verification code.'
          : step === 'otp'
          ? `Enter the 6-digit code sent to ${targetEmail}.`
          : step === 'password'
          ? 'Your code is verified. Set a strong new password for your workspace.'
          : 'You can now sign in with your new password.'
      }
      headline="OTP-verified account recovery."
      description="Verification codes are single-use, SHA-256 hashed, rate-limited against guessing, and expire automatically after 2 minutes."
    >
      {/* Step Progress Pills */}
      {step !== 'done' && (
        <div className="mb-6 flex items-center gap-2 font-mono text-[10.5px]">
          {[
            { id: 'email', label: '1. Email' },
            { id: 'otp', label: '2. Verify OTP' },
            { id: 'password', label: '3. New Password' },
          ].map((item) => {
            const active = step === item.id;
            const completed =
              (item.id === 'email' && (step === 'otp' || step === 'password')) ||
              (item.id === 'otp' && step === 'password');
            return (
              <span
                key={item.id}
                className={`flex-1 rounded-lg border px-2.5 py-1.5 text-center transition-colors ${
                  active
                    ? 'border-indigo-300 bg-indigo-50 text-indigo-700 font-semibold dark:border-cyan-400/40 dark:bg-cyan-500/12 dark:text-cyan-200'
                    : completed
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-500/10 dark:text-emerald-300'
                    : 'border-slate-200 bg-slate-50 text-slate-400 dark:border-slate-400/12 dark:bg-[#070914]/60 dark:text-slate-500'
                }`}
              >
                {item.label}
              </span>
            );
          })}
        </div>
      )}

      {serverError && (
        <div
          role="alert"
          className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
        >
          {serverError}
        </div>
      )}

      {/* STEP 1: Enter Email */}
      {step === 'email' && (
        <>
          <form onSubmit={emailForm.handleSubmit(onSubmitEmail)} className="space-y-4" noValidate>
            <div className="space-y-1.5">
              <Label htmlFor="email">Email Address</Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                placeholder="you@company.com"
                {...emailForm.register('email')}
              />
              {emailForm.formState.errors.email && (
                <p className="text-xs text-rose-600 dark:text-rose-400">
                  {emailForm.formState.errors.email.message}
                </p>
              )}
            </div>

            <Button type="submit" className="w-full" disabled={emailForm.formState.isSubmitting}>
              {emailForm.formState.isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Sending code...
                </>
              ) : (
                'Send 6-Digit Code'
              )}
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-600 dark:text-slate-400">
            Remember your password?{' '}
            <Link
              href="/login"
              className="font-semibold text-indigo-600 hover:text-indigo-700 dark:text-cyan-400 dark:hover:text-cyan-300 hover:underline"
            >
              Log in
            </Link>
          </p>
        </>
      )}

      {/* STEP 2: 6-Digit OTP + 2-Minute Countdown Timer */}
      {step === 'otp' && (
        <div className="space-y-5">
          {infoMessage && (
            <div className="flex items-start gap-2.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2.5 text-xs text-indigo-800 dark:border-cyan-400/20 dark:bg-cyan-500/[0.07] dark:text-cyan-200 leading-relaxed">
              <MailCheck className="h-4 w-4 shrink-0 text-indigo-600 dark:text-cyan-300 mt-0.5" strokeWidth={1.75} />
              <span>{infoMessage}</span>
            </div>
          )}

          <form onSubmit={handleVerifyOtp} className="space-y-5">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <Label>6-Digit Verification Code</Label>
                <button
                  type="button"
                  onClick={() => {
                    setServerError(null);
                    setStep('email');
                  }}
                  className="text-xs font-medium text-indigo-600 hover:text-indigo-700 dark:text-cyan-400 dark:hover:text-cyan-300 hover:underline cursor-pointer"
                >
                  Change email
                </button>
              </div>

              <div className="grid grid-cols-6 gap-2 sm:gap-2.5">
                {otpDigits.map((digit, idx) => (
                  <input
                    key={idx}
                    ref={(el) => {
                      otpRefs.current[idx] = el;
                    }}
                    type="text"
                    inputMode="numeric"
                    autoComplete={idx === 0 ? 'one-time-code' : 'off'}
                    maxLength={6}
                    value={digit}
                    onChange={(e) => handleOtpChange(idx, e.target.value)}
                    onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                    onPaste={handleOtpPaste}
                    aria-label={`Verification digit ${idx + 1}`}
                    autoFocus={idx === 0}
                    className="h-12 w-full rounded-xl border border-slate-200 bg-white text-center font-mono text-lg font-semibold text-slate-900 tabular-nums shadow-2xs transition-all focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-400/25 dark:bg-[#070915]/90 dark:text-slate-50 dark:shadow-[inset_0_1px_2px_rgba(0,0,0,0.4)] dark:focus:border-cyan-400 dark:focus:ring-cyan-400/25"
                  />
                ))}
              </div>
            </div>

            {/* Live 2-Minute Countdown Card */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/80 dark:border-slate-400/15 dark:bg-[#070914]/75 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                  <Clock
                    className={`h-3.5 w-3.5 ${
                      secondsLeft === 0
                        ? 'text-rose-500 dark:text-rose-400'
                        : secondsLeft <= 30
                        ? 'text-amber-500 dark:text-amber-400'
                        : 'text-indigo-600 dark:text-cyan-400'
                    }`}
                    strokeWidth={1.75}
                  />
                  {secondsLeft > 0 ? 'Code expires in' : 'Verification code expired'}
                </span>
                <span
                  className={`font-mono text-sm font-semibold tabular-nums ${
                    secondsLeft === 0
                      ? 'text-rose-600 dark:text-rose-400'
                      : secondsLeft <= 30
                      ? 'text-amber-600 dark:text-amber-300'
                      : 'text-indigo-700 dark:text-cyan-300'
                  }`}
                >
                  {formatTimer(secondsLeft)}
                </span>
              </div>

              <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    secondsLeft === 0
                      ? 'bg-rose-500'
                      : secondsLeft <= 30
                      ? 'bg-amber-400'
                      : 'bg-gradient-to-r from-indigo-600 via-violet-600 to-indigo-500 dark:from-indigo-500 dark:via-violet-500 dark:to-cyan-400'
                  }`}
                  style={{ width: `${progressPct}%` }}
                />
              </div>

              <div className="flex items-center justify-between pt-0.5">
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  Didn&apos;t receive the email?
                </span>
                <button
                  type="button"
                  disabled={secondsLeft > 0 || resending}
                  onClick={() => void handleResendOtp()}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-all ${
                    secondsLeft > 0 || resending
                      ? 'text-slate-400 dark:text-slate-500 cursor-not-allowed opacity-70'
                      : 'text-indigo-700 bg-indigo-50 border border-indigo-200 hover:bg-indigo-100 dark:text-cyan-300 dark:bg-cyan-500/12 dark:border-cyan-400/30 dark:hover:bg-cyan-500/20 dark:hover:text-cyan-200 cursor-pointer'
                  }`}
                >
                  {resending ? (
                    <>
                      <Loader2 className="h-3 w-3 animate-spin" />
                      Sending...
                    </>
                  ) : secondsLeft > 0 ? (
                    <>Resend in {formatTimer(secondsLeft)}</>
                  ) : (
                    <>
                      <RefreshCw className="h-3 w-3" strokeWidth={2} />
                      Resend Code
                    </>
                  )}
                </button>
              </div>
            </div>

            <Button
              type="submit"
              className="w-full"
              disabled={!otpComplete || secondsLeft <= 0 || verifyingOtp}
            >
              {verifyingOtp ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Verifying code...
                </>
              ) : (
                'Verify Code'
              )}
            </Button>
          </form>

          <p className="text-center text-sm text-slate-500 dark:text-slate-400">
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 font-medium text-slate-600 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-cyan-300"
            >
              <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
              Back to login
            </Link>
          </p>
        </div>
      )}

      {/* STEP 3: Set New Password */}
      {step === 'password' && (
        <form
          onSubmit={passwordForm.handleSubmit(onSubmitNewPassword)}
          className="space-y-4"
          noValidate
        >
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs text-emerald-800 dark:border-emerald-500/25 dark:bg-emerald-500/10 dark:text-emerald-300">
            <KeyRound className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" strokeWidth={1.75} />
            <span>Code verified for {targetEmail}</span>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="new-password">New Password</Label>
            <PasswordInput
              id="new-password"
              autoComplete="new-password"
              placeholder="Create a strong password"
              {...passwordForm.register('password')}
            />
            <div className="mt-2 grid gap-1 pt-0.5">
              {passwordChecks.map((check) => (
                <div
                  key={check.label}
                  className={`flex items-center gap-1.5 text-xs transition-colors ${
                    check.ok
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-slate-400 dark:text-slate-500'
                  }`}
                >
                  {check.ok ? (
                    <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={2} />
                  ) : (
                    <Circle className="h-3.5 w-3.5" strokeWidth={1.75} />
                  )}
                  <span>{check.label}</span>
                </div>
              ))}
            </div>
            {passwordForm.formState.errors.password && (
              <p className="text-xs text-rose-600 dark:text-rose-400">
                {passwordForm.formState.errors.password.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="confirm-new-password">Confirm New Password</Label>
            <PasswordInput
              id="confirm-new-password"
              autoComplete="new-password"
              placeholder="Repeat your new password"
              {...passwordForm.register('confirmPassword')}
            />
            {passwordForm.formState.errors.confirmPassword && (
              <p className="text-xs text-rose-600 dark:text-rose-400">
                {passwordForm.formState.errors.confirmPassword.message}
              </p>
            )}
          </div>

          <Button
            type="submit"
            className="w-full"
            disabled={passwordForm.formState.isSubmitting}
          >
            {passwordForm.formState.isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Updating password...
              </>
            ) : (
              'Reset Password'
            )}
          </Button>
        </form>
      )}

      {/* STEP 4: Done */}
      {step === 'done' && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-sm text-emerald-900 dark:border-emerald-500/25 dark:bg-emerald-500/10 dark:text-emerald-200 space-y-4">
          <div className="flex items-center gap-2 font-semibold text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="h-5 w-5" strokeWidth={1.75} />
            Password updated
          </div>
          <p className="leading-relaxed text-emerald-800 dark:text-emerald-100/90">
            {infoMessage || 'Your password has been reset successfully. Please log in.'}
          </p>
          <Button asChild className="w-full">
            <Link href="/login">Continue to Login</Link>
          </Button>
        </div>
      )}
    </AuthSplitLayout>
  );
}
