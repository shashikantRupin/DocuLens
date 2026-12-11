'use client';

import React, { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, KeyRound, Loader2, ShieldCheck, User } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  changePasswordFormSchema,
  ChangePasswordFormValues,
} from '@/features/auth/authSchemas';
import { useAuth } from '@/hooks/useAuth';
import { ApiClientError, apiFetch } from '@/lib/api';
import { formatDate } from '@/lib/utils';

export default function SettingsPage() {
  const { user } = useAuth();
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
    <div className="mx-auto max-w-3xl p-6 lg:p-8 space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Settings</h1>
        <p className="mt-1 text-sm text-slate-500">
          Manage your profile, account security, and workspace isolation settings.
        </p>
      </div>

      {/* Account Info */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <User className="h-4 w-4 text-blue-600" />
            <CardTitle>Profile Details</CardTitle>
          </div>
          <CardDescription>Your authenticated ViralLens account information.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2 text-sm">
          <div>
            <p className="text-xs font-medium text-slate-500">Full Name</p>
            <p className="mt-1 font-medium text-slate-900">{user?.name}</p>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Email Address</p>
            <div className="mt-1 flex items-center gap-2">
              <span className="font-medium text-slate-900">{user?.email}</span>
              {user?.isEmailVerified ? (
                <Badge variant="success">Verified</Badge>
              ) : (
                <Badge variant="secondary">Unverified</Badge>
              )}
            </div>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Member Since</p>
            <p className="mt-1 text-slate-700">
              {user?.createdAt ? formatDate(user.createdAt) : '—'}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Workspace Isolation</p>
            <p className="mt-1 inline-flex items-center gap-1.5 text-emerald-700 font-medium">
              <ShieldCheck className="h-4 w-4" />
              User-scoped vector filtering enabled
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Change Password */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-blue-600" />
            <CardTitle>Change Password</CardTitle>
          </div>
          <CardDescription>
            Update your password regularly to keep your documents private.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {successMsg && (
            <div className="mb-4 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {serverError && (
            <div
              role="alert"
              className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
            >
              {serverError}
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 max-w-md" noValidate>
            <div className="space-y-1.5">
              <Label htmlFor="currentPassword">Current Password</Label>
              <Input
                id="currentPassword"
                type="password"
                autoComplete="current-password"
                {...register('currentPassword')}
              />
              {errors.currentPassword && (
                <p className="text-xs text-red-600">{errors.currentPassword.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="newPassword">New Password</Label>
              <Input
                id="newPassword"
                type="password"
                autoComplete="new-password"
                {...register('newPassword')}
              />
              {errors.newPassword && (
                <p className="text-xs text-red-600">{errors.newPassword.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="confirmPassword">Confirm New Password</Label>
              <Input
                id="confirmPassword"
                type="password"
                autoComplete="new-password"
                {...register('confirmPassword')}
              />
              {errors.confirmPassword && (
                <p className="text-xs text-red-600">{errors.confirmPassword.message}</p>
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
    </div>
  );
}
