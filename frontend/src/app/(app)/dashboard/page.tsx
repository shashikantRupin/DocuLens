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

  return (
    <div className="mx-auto max-w-6xl p-6 lg:p-8 space-y-8">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Welcome back, {user?.name?.split(' ')[0] || 'there'}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Overview of your private document index and grounded AI conversations.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Dialog open={uploadOpen} onOpenChange={setUploadOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="h-4 w-4" />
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
              <MessageSquare className="h-4 w-4" />
              New Chat
            </Link>
          </Button>
        </div>
      </div>

      {/* Error State */}
      {isError && (
        <Card className="border-red-200 bg-red-50">
          <CardContent className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-5">
            <div className="flex items-start gap-3 text-red-800">
              <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-sm">Failed to load dashboard statistics</p>
                <p className="text-xs text-red-700 mt-0.5">
                  {error instanceof Error ? error.message : 'Please check your backend connection.'}
                </p>
              </div>
            </div>
            <Button variant="outline" size="sm" onClick={() => void refetch()}>
              <RefreshCw className="h-3.5 w-3.5" />
              Retry
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Stat Cards */}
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
            <Card>
              <CardContent className="p-5">
                <div className="flex items-center justify-between text-slate-500">
                  <span className="text-xs font-medium uppercase tracking-wider">
                    Total Documents
                  </span>
                  <FileText className="h-4 w-4 text-blue-600" />
                </div>
                <p className="mt-3 text-3xl font-bold text-slate-900">
                  {data?.stats.totalDocuments ?? 0}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {data?.stats.completedDocuments ?? 0} indexed and ready
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-5">
                <div className="flex items-center justify-between text-slate-500">
                  <span className="text-xs font-medium uppercase tracking-wider">
                    Total Conversations
                  </span>
                  <MessageSquare className="h-4 w-4 text-blue-600" />
                </div>
                <p className="mt-3 text-3xl font-bold text-slate-900">
                  {data?.stats.totalConversations ?? 0}
                </p>
                <p className="mt-1 text-xs text-slate-500">Private Q&amp;A threads</p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-5">
                <div className="flex items-center justify-between text-slate-500">
                  <span className="text-xs font-medium uppercase tracking-wider">
                    Active Chunks
                  </span>
                  <Layers className="h-4 w-4 text-emerald-600" />
                </div>
                <p className="mt-3 text-3xl font-bold text-slate-900">
                  {data?.stats.totalChunks ?? 0}
                </p>
                <p className="mt-1 text-xs text-slate-500">Vector-searchable passages</p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-5">
                <div className="flex items-center justify-between text-slate-500">
                  <span className="text-xs font-medium uppercase tracking-wider">
                    Index Health
                  </span>
                  <Database className="h-4 w-4 text-slate-500" />
                </div>
                <div className="mt-3 flex items-center gap-2">
                  <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                  <span className="text-lg font-semibold text-slate-900">
                    {(data?.stats.failedDocuments ?? 0) > 0
                      ? `${data?.stats.failedDocuments} Failed`
                      : 'Healthy'}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  {data?.stats.processingDocuments ?? 0} currently processing
                </p>
              </CardContent>
            </Card>
          </>
        )}
      </div>

      {/* Recent Lists */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Recent Documents */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Recent Documents</CardTitle>
              <CardDescription>Latest uploaded and indexed files</CardDescription>
            </div>
            <Link
              href="/documents"
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline"
            >
              View all <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="space-y-3">
                {Array.from({ length: 3 }).map((_, i) => (
                  <Skeleton key={i} className="h-14 w-full" />
                ))}
              </div>
            ) : !data?.recentDocuments.length ? (
              <div className="rounded-lg border border-dashed border-slate-200 p-8 text-center">
                <FileText className="mx-auto h-8 w-8 text-slate-300" />
                <p className="mt-2 text-sm font-medium text-slate-700">No documents uploaded yet</p>
                <p className="mt-1 text-xs text-slate-500">
                  Upload your first PDF, DOCX, or TXT document to start querying.
                </p>
                <Button size="sm" className="mt-4" onClick={() => setUploadOpen(true)}>
                  Upload Document
                </Button>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {data.recentDocuments.map((doc) => (
                  <Link
                    key={doc.id}
                    href={`/documents/${doc.id}`}
                    className="flex items-center justify-between gap-3 py-3 hover:bg-slate-50/80 -mx-2 px-2 rounded-lg transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <FileTypeBadge mimeType={doc.mimeType} />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-900">
                          {doc.originalFilename}
                        </p>
                        <p className="text-xs text-slate-500">
                          {formatBytes(doc.fileSize)} · v{doc.activeVersionNumber || 1} ·{' '}
                          {formatRelativeTime(doc.updatedAt)}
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
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Recent Conversations</CardTitle>
              <CardDescription>Resume your recent document Q&amp;A threads</CardDescription>
            </div>
            <Link
              href="/history"
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline"
            >
              View all <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="space-y-3">
                {Array.from({ length: 3 }).map((_, i) => (
                  <Skeleton key={i} className="h-14 w-full" />
                ))}
              </div>
            ) : !data?.recentConversations.length ? (
              <div className="rounded-lg border border-dashed border-slate-200 p-8 text-center">
                <MessageSquare className="mx-auto h-8 w-8 text-slate-300" />
                <p className="mt-2 text-sm font-medium text-slate-700">No conversations yet</p>
                <p className="mt-1 text-xs text-slate-500">
                  Ask a question about your uploaded documents to start a thread.
                </p>
                <Button size="sm" variant="outline" className="mt-4" asChild>
                  <Link href="/chat">Open AI Chat</Link>
                </Button>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {data.recentConversations.map((conv) => (
                  <Link
                    key={conv.id}
                    href={`/chat/${conv.id}`}
                    className="flex items-center justify-between gap-3 py-3 hover:bg-slate-50/80 -mx-2 px-2 rounded-lg transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                        <MessageSquare className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-900">{conv.title}</p>
                        <p className="text-xs text-slate-500">
                          Active {formatRelativeTime(conv.lastMessageAt)}
                        </p>
                      </div>
                    </div>
                    <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" />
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
