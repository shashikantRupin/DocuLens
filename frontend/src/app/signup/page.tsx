'use client';

import React, { useEffect, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, Circle, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm, useWatch } from 'react-hook-form';
import { toast } from 'sonner';
import { AuthSplitLayout } from '@/components/layout/AuthSplitLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PasswordInput } from '@/components/ui/password-input';
import { signupFormSchema, SignupFormValues } from '@/features/auth/authSchemas';
import { useAuth } from '@/hooks/useAuth';
import { ApiClientError, apiFetch, setAuthToken } from '@/lib/api';
import { UserDto } from '@/types/api';

export default function SignupPage() {
  const router = useRouter();
  const { setAuthenticatedUser, user, isLoading } = useAuth();
  const [serverError, setServerError] = useState<string | null>(null);

  useEffect(() => {
    if (!isLoading && user) {
      router.replace('/dashboard');
    }
  }, [isLoading, user, router]);

  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<SignupFormValues>({
    resolver: zodResolver(signupFormSchema),
  });

  const passwordValue = useWatch({ control, name: 'password' }) || '';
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

  const onSubmit = async (values: SignupFormValues) => {
    setServerError(null);
    try {
      const res = await apiFetch<{ user: UserDto; token?: string }>('/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          name: values.name,
          email: values.email,
          password: values.password,
        }),
      });
      if (res.data.token) {
        setAuthToken(res.data.token);
      }
      setAuthenticatedUser(res.data.user);
      toast.success('Account created! Welcome to ViralLens.');
      router.push('/dashboard');
      router.refresh();
    } catch (err) {
      const message =
        err instanceof ApiClientError ? err.message : 'Unable to create account. Please try again.';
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
      title="Create your account"
      subtitle="Start uploading documents and asking grounded AI questions in seconds."
      headline="Your private document knowledge base."
      description="Upload PDF, DOCX, and TXT files. Replace versions cleanly without mixing stale embeddings, and verify every answer."
    >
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
          <Label htmlFor="name">Full Name</Label>
          <Input id="name" autoComplete="name" placeholder="Alex Rivera" {...register('name')} />
          {errors.name && <p className="text-xs text-rose-600 dark:text-rose-400">{errors.name.message}</p>}
        </div>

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
          <Label htmlFor="password">Password</Label>
          <PasswordInput
            id="password"
            autoComplete="new-password"
            placeholder="Create a strong password"
            {...register('password')}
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
          {errors.password && (
            <p className="text-xs text-rose-600 dark:text-rose-400">{errors.password.message}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="confirmPassword">Confirm Password</Label>
          <PasswordInput
            id="confirmPassword"
            autoComplete="new-password"
            placeholder="Repeat your password"
            {...register('confirmPassword')}
          />
          {errors.confirmPassword && (
            <p className="text-xs text-rose-600 dark:text-rose-400">
              {errors.confirmPassword.message}
            </p>
          )}
        </div>

        <Button type="submit" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Creating account...
            </>
          ) : (
            'Create Account'
          )}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-slate-600 dark:text-slate-400">
        Already have an account?{' '}
        <Link
          href="/login"
          className="font-semibold text-indigo-600 hover:text-indigo-700 dark:text-cyan-400 dark:hover:text-cyan-300 hover:underline"
        >
          Log in
        </Link>
      </p>
    </AuthSplitLayout>
  );
}
