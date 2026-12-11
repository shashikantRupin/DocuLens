'use client';

import React, { Suspense, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { AuthSplitLayout } from '@/components/layout/AuthSplitLayout';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { PasswordInput } from '@/components/ui/password-input';
import {
  resetPasswordFormSchema,
  ResetPasswordFormValues,
} from '@/features/auth/authSchemas';
import { ApiClientError, apiFetch } from '@/lib/api';

function ResetPasswordContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token') || '';
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordFormSchema),
  });

  const onSubmit = async (values: ResetPasswordFormValues) => {
    if (!token) {
      setServerError('Reset token is missing from the URL. Please request a new reset link.');
      return;
    }

    setServerError(null);
    try {
      const res = await apiFetch<{ message: string }>('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({
          token,
          password: values.password,
        }),
      });
      setSuccessMessage(res.data.message);
      toast.success('Password reset successfully');
    } catch (err) {
      setServerError(
        err instanceof ApiClientError ? err.message : 'Unable to reset password. Link may be expired.'
      );
    }
  };

  return (
    <AuthSplitLayout
      title="Set new password"
      subtitle="Choose a strong password to regain access to your ViralLens workspace."
      headline="Single-use password reset."
      description="Once updated, your reset token is immediately invalidated and your previous password can no longer be used."
    >
      {successMessage ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-sm text-emerald-900 dark:border-emerald-500/25 dark:bg-emerald-500/10 dark:text-emerald-200 space-y-4">
          <div className="flex items-center gap-2 font-semibold text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="h-5 w-5" strokeWidth={1.75} />
            Password updated
          </div>
          <p className="text-emerald-800 dark:text-emerald-100/90">{successMessage}</p>
          <Button asChild className="w-full">
            <Link href="/login">Continue to Login</Link>
          </Button>
        </div>
      ) : (
        <>
          {!token && (
            <div
              role="alert"
              className="mb-5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-sm text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200"
            >
              No reset token found in this link.{' '}
              <Link href="/forgot-password" className="font-semibold underline">
                Verify with a 6-digit OTP
              </Link>
              .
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

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <div className="space-y-1.5">
              <Label htmlFor="password">New Password</Label>
              <PasswordInput
                id="password"
                autoComplete="new-password"
                placeholder="At least 8 chars, mixed case, number & symbol"
                {...register('password')}
              />
              {errors.password && (
                <p className="text-xs text-rose-600 dark:text-rose-400">{errors.password.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="confirmPassword">Confirm New Password</Label>
              <PasswordInput
                id="confirmPassword"
                autoComplete="new-password"
                placeholder="Re-enter your new password"
                {...register('confirmPassword')}
              />
              {errors.confirmPassword && (
                <p className="text-xs text-rose-600 dark:text-rose-400">
                  {errors.confirmPassword.message}
                </p>
              )}
            </div>

            <Button type="submit" className="w-full" disabled={isSubmitting || !token}>
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Resetting password...
                </>
              ) : (
                'Reset Password'
              )}
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-600 dark:text-slate-400">
            Back to{' '}
            <Link
              href="/login"
              className="font-semibold text-indigo-600 hover:text-indigo-700 dark:text-cyan-400 dark:hover:text-cyan-300 hover:underline"
            >
              Log in
            </Link>
          </p>
        </>
      )}
    </AuthSplitLayout>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F5F6FB] dark:bg-[#060711]" />}>
      <ResetPasswordContent />
    </Suspense>
  );
}
