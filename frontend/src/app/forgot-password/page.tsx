'use client';

import React, { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, Loader2, MailCheck } from 'lucide-react';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { AuthSplitLayout } from '@/components/layout/AuthSplitLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  forgotPasswordFormSchema,
  ForgotPasswordFormValues,
} from '@/features/auth/authSchemas';
import { ApiClientError, apiFetch } from '@/lib/api';

export default function ForgotPasswordPage() {
  const [submittedMessage, setSubmittedMessage] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordFormValues>({
    resolver: zodResolver(forgotPasswordFormSchema),
  });

  const onSubmit = async (values: ForgotPasswordFormValues) => {
    setServerError(null);
    try {
      const res = await apiFetch<{ message: string }>('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify(values),
      });
      setSubmittedMessage(res.data.message);
    } catch (err) {
      setServerError(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to process request. Please try again.'
      );
    }
  };

  return (
    <AuthSplitLayout
      title="Forgot password"
      subtitle="Enter your email address to receive a single-use password reset link."
      headline="Secure account recovery."
      description="Reset tokens are cryptographically random, hashed before storage, and expire automatically after 15 minutes."
    >
      {submittedMessage ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-sm text-emerald-900 space-y-3">
          <div className="flex items-center gap-2 font-semibold">
            <MailCheck className="h-5 w-5 text-emerald-600" />
            Check your inbox
          </div>
          <p className="leading-relaxed text-emerald-800">{submittedMessage}</p>
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600 hover:underline"
          >
            <ArrowLeft className="h-4 w-4" />
            Return to login
          </Link>
        </div>
      ) : (
        <>
          {serverError && (
            <div
              role="alert"
              className="mb-5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
            >
              {serverError}
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <div className="space-y-1.5">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                placeholder="you@company.com"
                {...register('email')}
              />
              {errors.email && <p className="text-xs text-red-600">{errors.email.message}</p>}
            </div>

            <Button type="submit" className="w-full" disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Sending link...
                </>
              ) : (
                'Send Reset Link'
              )}
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-600">
            Remember your password?{' '}
            <Link href="/login" className="font-semibold text-blue-600 hover:underline">
              Log in
            </Link>
          </p>
        </>
      )}
    </AuthSplitLayout>
  );
}
