'use client';

import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Database,
  FileText,
  Layers,
  MessageSquare,
  Plus,
  RefreshCw,
} from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { DocumentDropzone } from '@/features/documents/DocumentDropzone';
import { FileTypeBadge, StatusBadge } from '@/features/documents/StatusBadge';
import { useAuth } from '@/hooks/useAuth';
import { apiFetch } from '@/lib/api';
import { formatBytes, formatRelativeTime } from '@/lib/utils';
import { DashboardStatsResponse } from '@/types/api';

export default function DashboardPage() {
  const { user } = useAuth();
  const [uploadOpen, setUploadOpen] = useState(false);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['dashboard-stats'],
    queryFn: async () => {
      const res = await apiFetch<DashboardStatsResponse>('/dashboard/stats');
      return res.data;
    },
  });

  const failedCount = data?.stats.failedDocuments ?? 0;
  const processingCount = data?.stats.processingDocuments ?? 0;

  return (
    <div className="mx-auto max-w-6xl p-6 lg:p-8 space-y-8">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-indigo-600 dark:text-cyan-400">
            Workspace Overview
          </p>
          <h1 className="mt-1.5 text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            Welcome back,{' '}
            <span className="aurora-text">{user?.name?.split(' ')[0] || 'there'}</span>
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Monitor your private document index and jump back into grounded AI conversations.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Dialog open={uploadOpen} onOpenChange={setUploadOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="h-4 w-4" strokeWidth={2} />
                Quick Upload
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Upload Document</DialogTitle>
                <DialogDescription>
                  Upload a PDF, DOCX, or TXT document to index it for grounded AI chat.
                </DialogDescription>
              </DialogHeader>
              <div className="mt-4">
                <DocumentDropzone
                  compact
                  onSuccess={() => {
                    setUploadOpen(false);
                  }}
                />
              </div>
            </DialogContent>
          </Dialog>

          <Button variant="outline" asChild>
            <Link href="/chat">
              <MessageSquare className="h-4 w-4 text-indigo-600 dark:text-cyan-300" strokeWidth={1.75} />
              New Chat
            </Link>
          </Button>
        </div>
      </div>

      {/* Error State */}
      {isError && (
        <Card className="border-rose-200 bg-rose-50 dark:border-rose-500/30 dark:bg-rose-500/10">
          <CardContent className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-5">
            <div className="flex items-start gap-3 text-rose-800 dark:text-rose-200">
              <AlertCircle className="h-5 w-5 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" strokeWidth={1.75} />
              <div>
                <p className="font-semibold text-sm">Failed to load dashboard statistics</p>
                <p className="text-xs text-rose-700 dark:text-rose-300/80 mt-0.5">
                  {error instanceof Error ? error.message : 'Please check your backend connection.'}
                </p>
              </div>
            </div>
            <Button variant="outline" size="sm" onClick={() => void refetch()}>
              <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.75} />
              Retry
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Real Backend Stat Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {isLoading ? (
          Array.from({ length: 4 }).map((_, i) => (
            <Card key={i}>
              <CardContent className="p-5 space-y-3">
                <Skeleton className="h-4 w-28" />
                <Skeleton className="h-8 w-16" />
                <Skeleton className="h-3 w-36" />
              </CardContent>
            </Card>
          ))
        ) : (
          <>
            <Card className="group relative overflow-hidden glass-surface-hover">
              <div className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-indigo-400/10 dark:bg-cyan-500/12 blur-2xl transition-colors" />
              <CardContent className="relative p-5">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10.5px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Total Documents
                  </span>
                  <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-50 border border-indigo-100 text-indigo-600 dark:bg-cyan-500/12 dark:border-cyan-400/25 dark:text-cyan-300 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
                    <FileText className="h-4 w-4" strokeWidth={1.75} />
                  </div>
                </div>
                <p className="mt-3 text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-50 tabular-nums">
                  {data?.stats.totalDocuments ?? 0}
                </p>
                <p className="mt-1.5 font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  <span className="text-indigo-600 dark:text-cyan-300 font-medium">
                    {data?.stats.completedDocuments ?? 0}
                  </span>{' '}
                  indexed &amp; ready
                </p>
              </CardContent>
            </Card>

            <Card className="group relative overflow-hidden glass-surface-hover">
              <div className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-violet-400/10 dark:bg-violet-500/12 blur-2xl transition-colors" />
              <CardContent className="relative p-5">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10.5px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Conversations
                  </span>
                  <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-violet-50 border border-violet-100 text-violet-600 dark:bg-violet-500/12 dark:border-violet-400/25 dark:text-violet-300 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
                    <MessageSquare className="h-4 w-4" strokeWidth={1.75} />
                  </div>
                </div>
                <p className="mt-3 text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-50 tabular-nums">
                  {data?.stats.totalConversations ?? 0}
                </p>
                <p className="mt-1.5 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                  Private Q&amp;A threads
                </p>
              </CardContent>
            </Card>

            <Card className="group relative overflow-hidden glass-surface-hover">
              <div className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-sky-400/10 dark:bg-indigo-500/14 blur-2xl transition-colors" />
              <CardContent className="relative p-5">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10.5px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Active Chunks
                  </span>
                  <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-50 border border-sky-100 text-sky-600 dark:bg-indigo-500/15 dark:border-indigo-400/25 dark:text-indigo-300 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
                    <Layers className="h-4 w-4" strokeWidth={1.75} />
                  </div>
                </div>
                <p className="mt-3 text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-50 tabular-nums">
                  {data?.stats.totalChunks ?? 0}
                </p>
                <p className="mt-1.5 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                  Vector-searchable passages
                </p>
              </CardContent>
            </Card>

            <Card className="group relative overflow-hidden glass-surface-hover">
              <div
                className={`pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full blur-2xl transition-colors ${
                  failedCount > 0
                    ? 'bg-rose-400/12 dark:bg-rose-500/14'
                    : 'bg-emerald-400/12 dark:bg-emerald-500/12'
                }`}
              />
              <CardContent className="relative p-5">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10.5px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Index Health
                  </span>
                  <div
                    className={`flex h-8 w-8 items-center justify-center rounded-xl border dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] ${
                      failedCount > 0
                        ? 'bg-rose-50 border-rose-100 text-rose-600 dark:bg-rose-500/12 dark:border-rose-400/25 dark:text-rose-300'
                        : 'bg-emerald-50 border-emerald-100 text-emerald-600 dark:bg-emerald-500/12 dark:border-emerald-400/25 dark:text-emerald-300'
                    }`}
                  >
                    <Database className="h-4 w-4" strokeWidth={1.75} />
                  </div>
                </div>
                <div className="mt-3 flex items-center gap-2">
                  {failedCount > 0 ? (
                    <AlertCircle className="h-5 w-5 text-rose-600 dark:text-rose-400" strokeWidth={2} />
                  ) : (
                    <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" strokeWidth={2} />
                  )}
                  <span className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50 tabular-nums">
                    {failedCount > 0 ? `${failedCount} Failed` : 'Healthy'}
                  </span>
                </div>
                <p className="mt-1.5 font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  {processingCount} currently processing
                </p>
              </CardContent>
            </Card>
          </>
        )}
      </div>

      {/* Inline Dropzone for Fast Ingestion */}
      <DocumentDropzone compact />

      {/* Recent Lists */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Recent Documents */}
        <Card className="overflow-hidden">
          <CardHeader className="flex flex-row items-center justify-between border-b border-slate-100 bg-slate-50/60 dark:border-slate-400/10 dark:bg-[#070914]/50 pb-4">
            <div>
              <CardTitle className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-indigo-500 dark:bg-cyan-400 dark:shadow-[0_0_8px_rgba(56,189,248,0.8)]" />
                Recent Documents
              </CardTitle>
              <CardDescription className="mt-1">
                Latest uploaded and indexed files
              </CardDescription>
            </div>
            <Link
              href="/documents"
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium text-indigo-600 hover:bg-indigo-50 hover:text-indigo-700 dark:text-cyan-300 dark:hover:bg-cyan-500/10 dark:hover:text-cyan-200 transition-colors"
            >
              View all <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
            </Link>
          </CardHeader>
          <CardContent className="pt-4">
            {isLoading ? (
              <div className="space-y-3">
                {Array.from({ length: 3 }).map((_, i) => (
                  <Skeleton key={i} className="h-14 w-full" />
                ))}
              </div>
            ) : !data?.recentDocuments.length ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 dark:border-slate-400/20 dark:bg-[#060711]/55 p-8 text-center">
                <FileText className="mx-auto h-8 w-8 text-slate-300 dark:text-slate-600" strokeWidth={1.5} />
                <p className="mt-2.5 text-sm font-medium text-slate-700 dark:text-slate-200">
                  No documents uploaded yet
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Upload your first PDF, DOCX, or TXT document to start querying.
                </p>
                <Button size="sm" className="mt-4" onClick={() => setUploadOpen(true)}>
                  Upload Document
                </Button>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-400/10">
                {data.recentDocuments.map((doc) => (
                  <Link
                    key={doc.id}
                    href={`/documents/view?id=${doc.id}`}
                    className="flex items-center justify-between gap-3 py-3 hover:bg-slate-50 dark:hover:bg-white/[0.04] -mx-2.5 px-2.5 rounded-xl transition-colors group"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <FileTypeBadge mimeType={doc.mimeType} />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-900 group-hover:text-indigo-600 dark:text-slate-100 dark:group-hover:text-cyan-300 transition-colors">
                          {doc.originalFilename}
                        </p>
                        <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                          {formatBytes(doc.fileSize)} · v{doc.activeVersionNumber || 1} ·{' '}
                          {doc.pageCount}p · {formatRelativeTime(doc.updatedAt)}
                        </p>
                      </div>
                    </div>
                    <StatusBadge status={doc.processingStatus} />
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Recent Conversations */}
        <Card className="overflow-hidden">
          <CardHeader className="flex flex-row items-center justify-between border-b border-slate-100 bg-slate-50/60 dark:border-slate-400/10 dark:bg-[#070914]/50 pb-4">
            <div>
              <CardTitle className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-violet-500 dark:bg-violet-400 dark:shadow-[0_0_8px_rgba(167,139,250,0.8)]" />
                Recent Conversations
              </CardTitle>
              <CardDescription className="mt-1">
                Resume your recent document Q&amp;A threads
              </CardDescription>
            </div>
            <Link
              href="/history"
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium text-indigo-600 hover:bg-indigo-50 hover:text-indigo-700 dark:text-cyan-300 dark:hover:bg-cyan-500/10 dark:hover:text-cyan-200 transition-colors"
            >
              View all <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
            </Link>
          </CardHeader>
          <CardContent className="pt-4">
            {isLoading ? (
              <div className="space-y-3">
                {Array.from({ length: 3 }).map((_, i) => (
                  <Skeleton key={i} className="h-14 w-full" />
                ))}
              </div>
            ) : !data?.recentConversations.length ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 dark:border-slate-400/20 dark:bg-[#060711]/55 p-8 text-center">
                <MessageSquare className="mx-auto h-8 w-8 text-slate-300 dark:text-slate-600" strokeWidth={1.5} />
                <p className="mt-2.5 text-sm font-medium text-slate-700 dark:text-slate-200">
                  No conversations yet
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Ask a question about your uploaded documents to start a thread.
                </p>
                <Button size="sm" variant="outline" className="mt-4" asChild>
                  <Link href="/chat">Open AI Chat</Link>
                </Button>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-400/10">
                {data.recentConversations.map((conv) => (
                  <Link
                    key={conv.id}
                    href={`/chat?id=${conv.id}`}
                    className="flex items-center justify-between gap-3 py-3 hover:bg-slate-50 dark:hover:bg-white/[0.04] -mx-2.5 px-2.5 rounded-xl transition-colors group"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-violet-100 bg-violet-50 text-violet-600 dark:border-violet-400/25 dark:bg-violet-500/12 dark:text-violet-300 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
                        <MessageSquare className="h-4 w-4" strokeWidth={1.75} />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-900 group-hover:text-indigo-600 dark:text-slate-100 dark:group-hover:text-cyan-300 transition-colors">
                          {conv.title}
                        </p>
                        <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                          Active {formatRelativeTime(conv.lastMessageAt)}
                          {conv.documentIds.length > 0
                            ? ` · ${conv.documentIds.length} scoped doc${conv.documentIds.length > 1 ? 's' : ''}`
                            : ' · All docs'}
                        </p>
                      </div>
                    </div>
                    <ArrowRight
                      className="h-4 w-4 shrink-0 text-slate-400 group-hover:text-indigo-600 dark:text-slate-500 dark:group-hover:text-cyan-300 group-hover:translate-x-0.5 transition-all"
                      strokeWidth={1.75}
                    />
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
