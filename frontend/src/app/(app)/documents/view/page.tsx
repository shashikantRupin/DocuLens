'use client';

import React, { Suspense, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  FileText,
  History,
  Loader2,
  MessageSquare,
  Trash2,
  Upload,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { AuthenticatedPdfFrame } from '@/features/documents/AuthenticatedPdfFrame';
import { ReplaceDocumentDialog } from '@/features/documents/ReplaceDocumentDialog';
import { FileTypeBadge, StatusBadge } from '@/features/documents/StatusBadge';
import { apiFetch } from '@/lib/api';
import { formatBytes, formatDate } from '@/lib/utils';
import { DocumentDto, DocumentPageDto, DocumentVersionDto } from '@/types/api';

function DocumentDetailsContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const queryClient = useQueryClient();

  const documentId = searchParams.get('id') || '';
  const initialPage = Number(searchParams.get('page') || 1) || 1;
  const highlightText = searchParams.get('highlight') || '';

  const [manualPage, setManualPage] = useState<number | null>(null);
  const selectedPage = manualPage ?? initialPage;
  const [viewMode, setViewMode] = useState<'extracted' | 'pdf'>('extracted');
  const [replaceOpen, setReplaceOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const { data: docPagesData, isLoading, isError, error } = useQuery({
    queryKey: ['document-pages', documentId],
    enabled: Boolean(documentId),
    queryFn: async () => {
      const res = await apiFetch<{ document: DocumentDto; pages: DocumentPageDto[] }>(
        `/documents/${documentId}/pages`
      );
      return res.data;
    },
  });

  const { data: versionsData } = useQuery({
    queryKey: ['document-versions', documentId],
    enabled: Boolean(documentId),
    queryFn: async () => {
      const res = await apiFetch<{ versions: DocumentVersionDto[] }>(
        `/documents/${documentId}/versions`
      );
      return res.data.versions;
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async () => {
      await apiFetch(`/documents/${documentId}`, { method: 'DELETE' });
    },
    onSuccess: async () => {
      toast.success('Document deleted');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['documents'] }),
        queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] }),
        queryClient.invalidateQueries({ queryKey: ['command-documents'] }),
      ]);
      router.push('/documents');
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Failed to delete document');
    },
  });

  if (!documentId) {
    return (
      <div className="mx-auto max-w-4xl p-6 lg:p-8">
        <Card className="border-rose-200 bg-rose-50 dark:border-rose-500/30 dark:bg-rose-500/10">
          <CardContent className="p-8 text-center space-y-3">
            <AlertCircle className="mx-auto h-8 w-8 text-rose-500 dark:text-rose-400" strokeWidth={1.75} />
            <p className="font-semibold text-slate-900 dark:text-slate-100">Document unavailable</p>
            <p className="text-sm text-rose-700 dark:text-rose-200/80">
              No document ID was provided in the URL.
            </p>
            <Button variant="outline" asChild>
              <Link href="/documents">Back to My Documents</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="mx-auto max-w-6xl p-6 lg:p-8 space-y-6">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-48 w-full" />
        <Skeleton className="h-80 w-full" />
      </div>
    );
  }

  if (isError || !docPagesData?.document) {
    return (
      <div className="mx-auto max-w-4xl p-6 lg:p-8">
        <Card className="border-rose-200 bg-rose-50 dark:border-rose-500/30 dark:bg-rose-500/10">
          <CardContent className="p-8 text-center space-y-3">
            <AlertCircle className="mx-auto h-8 w-8 text-rose-500 dark:text-rose-400" strokeWidth={1.75} />
            <p className="font-semibold text-slate-900 dark:text-slate-100">Document unavailable</p>
            <p className="text-sm text-rose-700 dark:text-rose-200/80">
              {error instanceof Error ? error.message : 'Could not load this document.'}
            </p>
            <Button variant="outline" asChild>
              <Link href="/documents">Back to My Documents</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const doc = docPagesData.document;
  const pages = docPagesData.pages;
  const activePageData = pages.find((p) => p.pageNumber === selectedPage) || pages[0];
  const isPdf = doc.mimeType === 'application/pdf';

  return (
    <div className="mx-auto max-w-6xl p-6 lg:p-8 space-y-6">
      {/* Breadcrumb & Actions */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3 min-w-0">
          <Button variant="outline" size="icon" asChild>
            <Link href="/documents" aria-label="Back to documents">
              <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
            </Link>
          </Button>
          <FileTypeBadge mimeType={doc.mimeType} />
          <div className="min-w-0">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="truncate text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
                {doc.originalFilename}
              </h1>
              <StatusBadge status={doc.processingStatus} />
            </div>
            <p className="font-mono text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
              {formatBytes(doc.fileSize)} · Active v{doc.activeVersionNumber || 1} ·{' '}
              {doc.pageCount} pages · {doc.chunkCount} chunks · Uploaded {formatDate(doc.createdAt)}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" asChild>
            <Link href={`/chat?docId=${doc.id}`}>
              <MessageSquare className="h-4 w-4" strokeWidth={1.75} />
              Chat with Document
            </Link>
          </Button>
          <Button variant="outline" size="sm" onClick={() => setReplaceOpen(true)}>
            <Upload className="h-4 w-4" strokeWidth={1.75} />
            Replace Version
          </Button>
          <Button variant="destructive" size="sm" onClick={() => setDeleteOpen(true)}>
            <Trash2 className="h-4 w-4" strokeWidth={1.75} />
            Delete
          </Button>
        </div>
      </div>

      {doc.processingError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200">
          <strong className="text-rose-900 dark:text-rose-100">Processing Error:</strong>{' '}
          {doc.processingError}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Document Viewer / Pages */}
        <Card className="lg:col-span-2 overflow-hidden">
          <CardHeader className="flex flex-row items-center justify-between border-b border-slate-200/80 bg-slate-50/70 dark:border-slate-400/12 dark:bg-[#070914]/60 py-3.5">
            <div>
              <CardTitle className="text-sm">Document Content &amp; Citations</CardTitle>
              <CardDescription className="text-xs mt-0.5">
                Inspect extracted pages, reconstructed tables, or native PDF rendering
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              {isPdf && (
                <div className="flex items-center rounded-xl border border-slate-200 bg-white p-0.5 text-xs dark:border-slate-400/20 dark:bg-[#060711]/85">
                  <button
                    type="button"
                    onClick={() => setViewMode('extracted')}
                    className={`rounded-lg px-2.5 py-1 font-medium transition-colors cursor-pointer ${
                      viewMode === 'extracted'
                        ? 'bg-indigo-50 text-indigo-700 dark:bg-cyan-500/20 dark:text-cyan-200'
                        : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                    }`}
                  >
                    Indexed Text
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('pdf')}
                    className={`rounded-lg px-2.5 py-1 font-medium transition-colors cursor-pointer ${
                      viewMode === 'pdf'
                        ? 'bg-indigo-50 text-indigo-700 dark:bg-cyan-500/20 dark:text-cyan-200'
                        : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                    }`}
                  >
                    PDF Viewer
                  </button>
                </div>
              )}
            </div>
          </CardHeader>

          <CardContent className="p-0">
            {viewMode === 'pdf' && isPdf ? (
              <AuthenticatedPdfFrame
                documentId={doc.id}
                page={selectedPage}
                title={doc.originalFilename}
                className="h-[640px] w-full border-0 bg-slate-50 dark:bg-[#060711]"
              />
            ) : pages.length === 0 ? (
              <div className="p-12 text-center text-sm text-slate-500 dark:text-slate-400">
                <FileText className="mx-auto h-8 w-8 text-slate-300 dark:text-slate-600 mb-2" strokeWidth={1.5} />
                No indexed pages available for this document yet.
              </div>
            ) : (
              <div>
                {/* Page Switcher */}
                <div className="flex items-center justify-between border-b border-slate-100 px-5 py-2.5 bg-white dark:border-slate-400/10 dark:bg-[#070914]/40">
                  <span className="font-mono text-xs font-medium text-slate-600 dark:text-slate-300 tabular-nums">
                    Page {activePageData?.pageNumber} of {doc.pageCount || pages.length}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={selectedPage <= 1}
                      onClick={() => setManualPage(Math.max(1, selectedPage - 1))}
                    >
                      <ChevronLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
                      Prev
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={selectedPage >= (doc.pageCount || pages.length)}
                      onClick={() =>
                        setManualPage(Math.min(doc.pageCount || pages.length, selectedPage + 1))
                      }
                    >
                      Next
                      <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.75} />
                    </Button>
                  </div>
                </div>

                {highlightText && (
                  <div className="border-b border-amber-200 bg-amber-50/90 px-5 py-3 text-xs text-amber-900 dark:border-amber-400/25 dark:bg-amber-500/10 dark:text-amber-200">
                    <span className="font-semibold text-amber-950 dark:text-amber-100">
                      Cited passage:{' '}
                    </span>
                    {highlightText}
                  </div>
                )}

                <div className="max-h-[560px] overflow-y-auto p-5 space-y-4">
                  {activePageData?.chunks.map((chunk) => {
                    const isCited =
                      highlightText &&
                      chunk.content
                        .toLowerCase()
                        .includes(highlightText.slice(0, 40).toLowerCase());
                    return (
                      <div
                        key={chunk.id}
                        className={`rounded-xl border p-4 text-sm leading-relaxed transition-colors ${
                          isCited
                            ? 'border-amber-300 bg-amber-50/70 shadow-xs dark:border-amber-400/50 dark:bg-amber-500/10 dark:shadow-[0_0_24px_rgba(245,158,11,0.1)]'
                            : 'border-slate-200/85 bg-slate-50/50 dark:border-slate-400/14 dark:bg-[#070914]/65'
                        }`}
                      >
                        <div className="mb-2.5 flex items-center justify-between font-mono text-[11px] text-slate-400">
                          <span>
                            Chunk #{chunk.chunkIndex + 1}
                            {chunk.sectionTitle ? ` · ${chunk.sectionTitle}` : ''}
                          </span>
                          {chunk.hasTable && <Badge variant="blue">Contains Table</Badge>}
                        </div>
                        <div className="prose-dark">
                          <ReactMarkdown remarkPlugins={[remarkGfm]}>{chunk.content}</ReactMarkdown>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Version History Sidebar */}
        <Card className="h-fit">
          <CardHeader className="border-b border-slate-100 dark:border-slate-400/12 pb-4">
            <div className="flex items-center gap-2">
              <History className="h-4 w-4 text-indigo-600 dark:text-cyan-400" strokeWidth={1.75} />
              <CardTitle className="text-sm">Version History</CardTitle>
            </div>
            <CardDescription className="text-xs mt-1">
              Only the active version is searchable in RAG chat.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 pt-4">
            {!versionsData?.length ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No version history available.
              </p>
            ) : (
              versionsData.map((version) => (
                <div
                  key={version.id}
                  className={`rounded-xl border p-3.5 text-xs space-y-1.5 ${
                    version.isActive
                      ? 'border-indigo-200 bg-indigo-50/55 dark:border-cyan-400/35 dark:bg-cyan-500/[0.08]'
                      : 'border-slate-200/80 bg-slate-50/60 dark:border-slate-400/12 dark:bg-[#070914]/55'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      Version {version.versionNumber}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {version.isActive && <Badge variant="blue">Active</Badge>}
                      <StatusBadge status={version.processingStatus} />
                    </div>
                  </div>
                  <p className="truncate text-slate-600 dark:text-slate-300">
                    {version.originalFilename}
                  </p>
                  <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    {formatBytes(version.fileSize)} · {version.chunkCount} chunks ·{' '}
                    {formatDate(version.createdAt)}
                  </p>
                  {version.processingError && (
                    <p className="text-rose-600 dark:text-rose-400">{version.processingError}</p>
                  )}
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <ReplaceDocumentDialog document={doc} open={replaceOpen} onOpenChange={setReplaceOpen} />

      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Document</DialogTitle>
            <DialogDescription>
              Are you sure you want to permanently delete{' '}
              <strong className="text-slate-900 dark:text-slate-100">{doc.originalFilename}</strong>
              ? This removes the stored file, all version records, and all indexed embeddings.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={deleteMutation.isPending}
              onClick={() => deleteMutation.mutate()}
            >
              {deleteMutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Deleting...
                </>
              ) : (
                'Delete Permanently'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function DocumentDetailsPage() {
  return (
    <Suspense fallback={<div className="p-8" />}>
      <DocumentDetailsContent />
    </Suspense>
  );
}
