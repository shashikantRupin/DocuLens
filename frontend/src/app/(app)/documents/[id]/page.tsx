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
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { ReplaceDocumentDialog } from '@/features/documents/ReplaceDocumentDialog';
import { FileTypeBadge, StatusBadge } from '@/features/documents/StatusBadge';
import { apiFetch, getDocumentFileUrl } from '@/lib/api';
import { formatBytes, formatDate } from '@/lib/utils';
import { DocumentDto, DocumentPageDto, DocumentVersionDto } from '@/types/api';

function DocumentDetailsContent() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const queryClient = useQueryClient();

  const documentId = params.id;
  const initialPage = Number(searchParams.get('page') || 1) || 1;
  const highlightText = searchParams.get('highlight') || '';

  const [manualPage, setManualPage] = useState<number | null>(null);
  const selectedPage = manualPage ?? initialPage;
  const [viewMode, setViewMode] = useState<'extracted' | 'pdf'>('extracted');
  const [replaceOpen, setReplaceOpen] = useState(false);

  const { data: docPagesData, isLoading, isError, error } = useQuery({
    queryKey: ['document-pages', documentId],
    queryFn: async () => {
      const res = await apiFetch<{ document: DocumentDto; pages: DocumentPageDto[] }>(
        `/documents/${documentId}/pages`
      );
      return res.data;
    },
  });

  const { data: versionsData } = useQuery({
    queryKey: ['document-versions', documentId],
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
      ]);
      router.push('/documents');
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Failed to delete document');
    },
  });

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
        <Card className="border-red-200 bg-red-50">
          <CardContent className="p-8 text-center space-y-3">
            <AlertCircle className="mx-auto h-8 w-8 text-red-600" />
            <p className="font-semibold text-red-900">Document unavailable</p>
            <p className="text-sm text-red-700">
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
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <FileTypeBadge mimeType={doc.mimeType} />
          <div className="min-w-0">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="truncate text-xl font-bold text-slate-900">{doc.originalFilename}</h1>
              <StatusBadge status={doc.processingStatus} />
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              {formatBytes(doc.fileSize)} · Active v{doc.activeVersionNumber || 1} ·{' '}
              {doc.pageCount} pages · {doc.chunkCount} chunks · Uploaded {formatDate(doc.createdAt)}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link href={`/chat?docId=${doc.id}`}>
              <MessageSquare className="h-4 w-4" />
              Chat with Document
            </Link>
          </Button>
          <Button variant="outline" size="sm" onClick={() => setReplaceOpen(true)}>
            <Upload className="h-4 w-4" />
            Replace Version
          </Button>
          <Button
            variant="destructive"
            size="sm"
            disabled={deleteMutation.isPending}
            onClick={() => deleteMutation.mutate()}
          >
            {deleteMutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Trash2 className="h-4 w-4" />
            )}
            Delete
          </Button>
        </div>
      </div>

      {doc.processingError && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          <strong>Processing Error:</strong> {doc.processingError}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Document Viewer / Pages */}
        <Card className="lg:col-span-2 overflow-hidden">
          <CardHeader className="flex flex-row items-center justify-between border-b border-slate-100 bg-slate-50/70 py-3.5">
            <div>
              <CardTitle className="text-sm">Document Content &amp; Citations</CardTitle>
              <CardDescription className="text-xs">
                Inspect extracted pages, tables, or native PDF rendering
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              {isPdf && (
                <div className="flex items-center rounded-lg border border-slate-200 bg-white p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setViewMode('extracted')}
                    className={`rounded-md px-2.5 py-1 font-medium cursor-pointer ${
                      viewMode === 'extracted'
                        ? 'bg-blue-50 text-blue-700'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Indexed Text
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('pdf')}
                    className={`rounded-md px-2.5 py-1 font-medium cursor-pointer ${
                      viewMode === 'pdf'
                        ? 'bg-blue-50 text-blue-700'
                        : 'text-slate-600 hover:text-slate-900'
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
              <iframe
                key={`${doc.id}-${selectedPage}`}
                src={getDocumentFileUrl(doc.id, selectedPage)}
                title={doc.originalFilename}
                className="h-[640px] w-full border-0"
              />
            ) : pages.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                <FileText className="mx-auto h-8 w-8 text-slate-300 mb-2" />
                No indexed pages available for this document yet.
              </div>
            ) : (
              <div>
                {/* Page Switcher */}
                <div className="flex items-center justify-between border-b border-slate-100 px-5 py-2.5 bg-white">
                  <span className="text-xs font-medium text-slate-600">
                    Page {activePageData?.pageNumber} of {doc.pageCount || pages.length}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={selectedPage <= 1}
                      onClick={() => setManualPage(Math.max(1, selectedPage - 1))}
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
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
                      <ChevronRight className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>

                {highlightText && (
                  <div className="border-b border-amber-200 bg-amber-50/90 px-5 py-3 text-xs text-amber-900">
                    <span className="font-semibold">Cited passage: </span>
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
                        className={`rounded-lg border p-4 text-sm leading-relaxed ${
                          isCited
                            ? 'border-amber-400 bg-amber-50/70 shadow-xs'
                            : 'border-slate-200 bg-white'
                        }`}
                      >
                        <div className="mb-2 flex items-center justify-between text-xs text-slate-400">
                          <span>
                            Chunk #{chunk.chunkIndex + 1}
                            {chunk.sectionTitle ? ` · ${chunk.sectionTitle}` : ''}
                          </span>
                          {chunk.hasTable && <Badge variant="secondary">Contains Table</Badge>}
                        </div>
                        <div className="prose prose-sm max-w-none prose-slate">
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
          <CardHeader>
            <div className="flex items-center gap-2">
              <History className="h-4 w-4 text-blue-600" />
              <CardTitle className="text-sm">Version History</CardTitle>
            </div>
            <CardDescription className="text-xs">
              Only the active version is searchable in RAG chat.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {!versionsData?.length ? (
              <p className="text-xs text-slate-500">No version history available.</p>
            ) : (
              versionsData.map((version) => (
                <div
                  key={version.id}
                  className={`rounded-lg border p-3.5 text-xs space-y-1.5 ${
                    version.isActive
                      ? 'border-blue-200 bg-blue-50/50'
                      : 'border-slate-200 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-900">
                      Version {version.versionNumber}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {version.isActive && <Badge variant="default">Active</Badge>}
                      <StatusBadge status={version.processingStatus} />
                    </div>
                  </div>
                  <p className="truncate text-slate-600">{version.originalFilename}</p>
                  <p className="text-slate-400">
                    {formatBytes(version.fileSize)} · {version.chunkCount} chunks ·{' '}
                    {formatDate(version.createdAt)}
                  </p>
                  {version.processingError && (
                    <p className="text-red-600">{version.processingError}</p>
                  )}
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <ReplaceDocumentDialog
        document={doc}
        open={replaceOpen}
        onOpenChange={setReplaceOpen}
      />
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
