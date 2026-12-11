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
import { loginFormSchema, LoginFormValues } from '@/features/auth/authSchemas';
import { useAuth } from '@/hooks/useAuth';
import { ApiClientError, apiFetch } from '@/lib/api';
import { UserDto } from '@/types/api';

function LoginFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { setAuthenticatedUser, user } = useAuth();
  const [serverError, setServerError] = useState<string | null>(null);
  const [verifiedMessage, setVerifiedMessage] = useState<string | null>(null);

  const verifyToken = searchParams.get('verifyToken');
  const nextPath = searchParams.get('next') || '/dashboard';

  useEffect(() => {
    if (user) {
      router.replace(nextPath);
    }
  }, [user, nextPath, router]);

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
      const res = await apiFetch<{ user: UserDto }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify(values),
      });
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

  return (
    <AuthSplitLayout
      title="Log in to your account"
      subtitle="Access your isolated document workspace and RAG conversations."
      headline="Accurate. Private. Verifiable."
      description="Every answer is grounded in your uploaded documents with clickable page-level citations and strict user-level isolation."
    >
      {verifiedMessage && (
        <div className="mb-5 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800">
          <MailCheck className="h-4 w-4 shrink-0" />
          <span>{verifiedMessage}</span>
        </div>
      )}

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

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="password">Password</Label>
            <Link
              href="/forgot-password"
              className="text-xs font-medium text-blue-600 hover:text-blue-700 hover:underline"
            >
              Forgot Password?
            </Link>
          </div>
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            placeholder="••••••••"
            {...register('password')}
          />
          {errors.password && <p className="text-xs text-red-600">{errors.password.message}</p>}
        </div>

        <Button type="submit" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Signing in...
            </>
          ) : (
            'Log In'
          )}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-slate-600">
        New to ViralLens?{' '}
        <Link href="/signup" className="font-semibold text-blue-600 hover:underline">
          Create an account
        </Link>
      </p>
    </AuthSplitLayout>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-white" />}>
      <LoginFormContent />
    </Suspense>
  );
}
