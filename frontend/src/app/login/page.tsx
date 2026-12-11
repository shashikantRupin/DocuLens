'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2, MailCheck } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { AuthSplitLayout } from '@/components/layout/AuthSplitLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PasswordInput } from '@/components/ui/password-input';
import { loginFormSchema, LoginFormValues } from '@/features/auth/authSchemas';
import { useAuth } from '@/hooks/useAuth';
import { ApiClientError, apiFetch, setAuthToken } from '@/lib/api';
import { UserDto } from '@/types/api';

function LoginFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { setAuthenticatedUser, user, isLoading } = useAuth();
  const [serverError, setServerError] = useState<string | null>(null);
  const [verifiedMessage, setVerifiedMessage] = useState<string | null>(null);

  const verifyToken = searchParams.get('verifyToken');
  const nextPath = searchParams.get('next') || '/dashboard';

  useEffect(() => {
    if (!isLoading && user) {
      router.replace(nextPath);
    }
  }, [isLoading, user, nextPath, router]);

  useEffect(() => {
    if (!verifyToken) return;
    let cancelled = false;
    apiFetch<{ message: string }>('/auth/verify-email', {
      method: 'POST',
      body: JSON.stringify({ token: verifyToken }),
    })
      .then((res) => {
        if (!cancelled) {
          setVerifiedMessage(res.data.message);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setServerError(err instanceof Error ? err.message : 'Email verification failed');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [verifyToken]);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginFormSchema),
  });

  const onSubmit = async (values: LoginFormValues) => {
    setServerError(null);
    try {
      const res = await apiFetch<{ user: UserDto; token?: string }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify(values),
      });
      if (res.data.token) {
        setAuthToken(res.data.token);
      }
      setAuthenticatedUser(res.data.user);
      toast.success('Welcome back!');
      router.push(nextPath);
      router.refresh();
    } catch (err) {
      const message =
        err instanceof ApiClientError ? err.message : 'Unable to sign in. Please try again.';
      setServerError(message);
    }
  };

  if (user) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#F5F6FB] dark:bg-[#060711] text-slate-500 dark:text-slate-400 gap-3">
        <Loader2 className="h-6 w-6 animate-spin text-indigo-600 dark:text-cyan-400" />
        <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
          Redirecting to your dashboard...
        </p>
      </div>
    );
  }

  return (
    <AuthSplitLayout
      title="Log in to your workspace"
      subtitle="Access your isolated document index and grounded RAG conversations."
      headline="Accurate. Private. Verifiable."
      description="Every answer is grounded in your uploaded documents with clickable page-level citations and strict user-level isolation."
    >
      {verifiedMessage && (
        <div className="mb-5 flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800 dark:border-emerald-500/25 dark:bg-emerald-500/10 dark:text-emerald-300">
          <MailCheck className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" strokeWidth={1.75} />
          <span>{verifiedMessage}</span>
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
          <Label htmlFor="email">Email Address</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="you@company.com"
            {...register('email')}
          />
          {errors.email && <p className="text-xs text-rose-600 dark:text-rose-400">{errors.email.message}</p>}
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="password">Password</Label>
            <Link
              href="/forgot-password"
              className="text-xs font-medium text-indigo-600 hover:text-indigo-700 dark:text-cyan-400 dark:hover:text-cyan-300 hover:underline"
            >
              Forgot Password?
            </Link>
          </div>
          <PasswordInput
            id="password"
            autoComplete="current-password"
            placeholder="Enter your password"
            {...register('password')}
          />
          {errors.password && (
            <p className="text-xs text-rose-600 dark:text-rose-400">{errors.password.message}</p>
          )}
        </div>

        <Button type="submit" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Signing in...
            </>
          ) : (
            'Sign In to Workspace'
          )}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-slate-600 dark:text-slate-400">
        New to ViralLens?{' '}
        <Link
          href="/signup"
          className="font-semibold text-indigo-600 hover:text-indigo-700 dark:text-cyan-400 dark:hover:text-cyan-300 hover:underline"
        >
          Create an account
        </Link>
      </p>
    </AuthSplitLayout>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F5F6FB] dark:bg-[#060711]" />}>
      <LoginFormContent />
    </Suspense>
  );
}
