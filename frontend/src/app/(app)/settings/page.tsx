'use client';

import React, { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, KeyRound, Loader2, ShieldCheck, User } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { PasswordInput } from '@/components/ui/password-input';
import {
  changePasswordFormSchema,
  ChangePasswordFormValues,
} from '@/features/auth/authSchemas';
import { useAuth } from '@/hooks/useAuth';
import { ApiClientError, apiFetch } from '@/lib/api';
import { formatDate } from '@/lib/utils';

export default function SettingsPage() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<'general' | 'security'>('general');
  const [serverError, setServerError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ChangePasswordFormValues>({
    resolver: zodResolver(changePasswordFormSchema),
  });

  const onSubmit = async (values: ChangePasswordFormValues) => {
    setServerError(null);
    setSuccessMsg(null);
    try {
      const res = await apiFetch<{ message: string }>('/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({
          currentPassword: values.currentPassword,
          newPassword: values.newPassword,
        }),
      });
      setSuccessMsg(res.data.message);
      toast.success('Password updated');
      reset();
    } catch (err) {
      setServerError(err instanceof ApiClientError ? err.message : 'Unable to change password');
    }
  };

  return (
    <div className="mx-auto max-w-4xl p-6 lg:p-8 space-y-6">
      <div>
        <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-indigo-600 dark:text-cyan-400">
          Account &amp; Security
        </p>
        <h1 className="mt-1.5 text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
          Settings
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Manage your profile, account security, and workspace isolation settings.
        </p>
      </div>

      {/* Tab Navigation */}
      <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-2xs dark:border-slate-400/18 dark:bg-[#0B0D1C]/85">
        <button
          type="button"
          onClick={() => setActiveTab('general')}
          className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-medium transition-all cursor-pointer ${
            activeTab === 'general'
              ? 'bg-indigo-50 text-indigo-700 border border-indigo-200 dark:bg-cyan-500/18 dark:text-white dark:border-cyan-400/30 shadow-2xs'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200 border border-transparent'
          }`}
        >
          <User className="h-3.5 w-3.5 text-indigo-600 dark:text-cyan-300" strokeWidth={1.75} />
          Profile &amp; Isolation
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('security')}
          className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-medium transition-all cursor-pointer ${
            activeTab === 'security'
              ? 'bg-indigo-50 text-indigo-700 border border-indigo-200 dark:bg-cyan-500/18 dark:text-white dark:border-cyan-400/30 shadow-2xs'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200 border border-transparent'
          }`}
        >
          <KeyRound className="h-3.5 w-3.5 text-violet-600 dark:text-violet-300" strokeWidth={1.75} />
          Password &amp; Security
        </button>
      </div>

      {activeTab === 'general' ? (
        <Card>
          <CardHeader className="border-b border-slate-100 dark:border-slate-400/12 pb-4">
            <div className="flex items-center gap-2">
              <User className="h-4 w-4 text-indigo-600 dark:text-cyan-400" strokeWidth={1.75} />
              <CardTitle>Profile Details</CardTitle>
            </div>
            <CardDescription className="mt-1">
              Your authenticated ViralLens account information.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2 pt-5 text-sm">
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 dark:border-slate-400/14 dark:bg-[#070914]/70 p-4">
              <p className="font-mono text-[10.5px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Full Name
              </p>
              <p className="mt-1.5 font-medium text-slate-900 dark:text-slate-100">{user?.name}</p>
            </div>

            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 dark:border-slate-400/14 dark:bg-[#070914]/70 p-4">
              <p className="font-mono text-[10.5px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Email Address
              </p>
              <div className="mt-1.5 flex items-center gap-2 flex-wrap">
                <span className="font-medium text-slate-900 dark:text-slate-100">
                  {user?.email}
                </span>
                {user?.isEmailVerified ? (
                  <Badge variant="success">Verified</Badge>
                ) : (
                  <Badge variant="secondary">Unverified</Badge>
                )}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 dark:border-slate-400/14 dark:bg-[#070914]/70 p-4">
              <p className="font-mono text-[10.5px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Member Since
              </p>
              <p className="mt-1.5 font-mono text-xs text-slate-700 dark:text-slate-300 tabular-nums">
                {user?.createdAt ? formatDate(user.createdAt) : '—'}
              </p>
            </div>

            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 dark:border-emerald-500/20 dark:bg-emerald-500/[0.06] p-4">
              <p className="font-mono text-[10.5px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Workspace Isolation
              </p>
              <p className="mt-1.5 inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-300 font-medium text-xs">
                <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" strokeWidth={1.75} />
                User-scoped vector filtering enabled
              </p>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader className="border-b border-slate-100 dark:border-slate-400/12 pb-4">
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-indigo-600 dark:text-cyan-400" strokeWidth={1.75} />
              <CardTitle>Change Password</CardTitle>
            </div>
            <CardDescription className="mt-1">
              Update your password regularly to keep your documents private.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-5">
            {successMsg && (
              <div className="mb-4 flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800 dark:border-emerald-500/25 dark:bg-emerald-500/10 dark:text-emerald-300">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" strokeWidth={1.75} />
                <span>{successMsg}</span>
              </div>
            )}

            {serverError && (
              <div
                role="alert"
                className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
              >
                {serverError}
              </div>
            )}

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 max-w-md" noValidate>
              <div className="space-y-1.5">
                <Label htmlFor="currentPassword">Current Password</Label>
                <PasswordInput
                  id="currentPassword"
                  autoComplete="current-password"
                  placeholder="Enter current password"
                  {...register('currentPassword')}
                />
                {errors.currentPassword && (
                  <p className="text-xs text-rose-600 dark:text-rose-400">
                    {errors.currentPassword.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="newPassword">New Password</Label>
                <PasswordInput
                  id="newPassword"
                  autoComplete="new-password"
                  placeholder="Enter new strong password"
                  {...register('newPassword')}
                />
                {errors.newPassword && (
                  <p className="text-xs text-rose-600 dark:text-rose-400">
                    {errors.newPassword.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="confirmPassword">Confirm New Password</Label>
                <PasswordInput
                  id="confirmPassword"
                  autoComplete="new-password"
                  placeholder="Repeat new password"
                  {...register('confirmPassword')}
                />
                {errors.confirmPassword && (
                  <p className="text-xs text-rose-600 dark:text-rose-400">
                    {errors.confirmPassword.message}
                  </p>
                )}
              </div>

              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Updating...
                  </>
                ) : (
                  'Update Password'
                )}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
