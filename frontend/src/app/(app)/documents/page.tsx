'use client';

import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowUpDown,
  CheckSquare,
  Eye,
  FileText,
  LayoutGrid,
  List,
  Loader2,
  MessageSquare,
  RefreshCw,
  Search,
  Square,
  Trash2,
  Upload,
} from 'lucide-react';
import Link from 'next/link';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { DocumentDropzone } from '@/features/documents/DocumentDropzone';
import { ReplaceDocumentDialog } from '@/features/documents/ReplaceDocumentDialog';
import { FileTypeBadge, StatusBadge } from '@/features/documents/StatusBadge';
import { apiFetch } from '@/lib/api';
import { formatBytes, formatDate } from '@/lib/utils';
import { DocumentDto } from '@/types/api';

type StatusFilter = 'ALL' | 'COMPLETED' | 'PROCESSING' | 'FAILED';
type SortField = 'createdAt' | 'originalFilename' | 'fileSize' | 'pageCount';
type SortDir = 'asc' | 'desc';

export default function DocumentsPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table');
  const [sortField, setSortField] = useState<SortField>('createdAt');
  const [sortDir, setSortDir] = useState<SortDir>('desc');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [replaceTarget, setReplaceTarget] = useState<DocumentDto | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DocumentDto | null>(null);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['documents', search, statusFilter],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (statusFilter !== 'ALL') params.set('status', statusFilter);
      params.set('limit', '50');
      const res = await apiFetch<{
        documents: DocumentDto[];
        pagination: { total: number };
      }>(`/documents?${params.toString()}`);
      return res.data;
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (docId: string) => {
      await apiFetch(`/documents/${docId}`, { method: 'DELETE' });
    },
    onSuccess: async (_res, docId) => {
      toast.success('Document and all associated embeddings deleted');
      setDeleteTarget(null);
      setSelectedIds((prev) => prev.filter((id) => id !== docId));
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['documents'] }),
        queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] }),
        queryClient.invalidateQueries({ queryKey: ['command-documents'] }),
      ]);
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Failed to delete document');
    },
  });

  const sortedDocuments = useMemo(() => {
    const docs = [...(data?.documents || [])];
    docs.sort((a, b) => {
      let cmp = 0;
      if (sortField === 'originalFilename') {
        cmp = a.originalFilename.localeCompare(b.originalFilename);
      } else if (sortField === 'fileSize') {
        cmp = a.fileSize - b.fileSize;
      } else if (sortField === 'pageCount') {
        cmp = a.pageCount - b.pageCount;
      } else {
        cmp = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return docs;
  }, [data?.documents, sortField, sortDir]);

  const totalCount = data?.pagination.total ?? sortedDocuments.length;

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir(field === 'originalFilename' ? 'asc' : 'desc');
    }
  };

  const toggleSelect = (docId: string) => {
    setSelectedIds((prev) =>
      prev.includes(docId) ? prev.filter((id) => id !== docId) : [...prev, docId]
    );
  };

  const completedSelectedIds = selectedIds.filter((id) =>
    sortedDocuments.some((d) => d.id === id && d.processingStatus === 'COMPLETED')
  );

  return (
    <div className="mx-auto max-w-6xl p-6 lg:p-8 space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-indigo-600 dark:text-cyan-400">
            Knowledge Base
          </p>
          <h1 className="mt-1.5 text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            My Documents
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Upload, inspect pages &amp; tables, replace versions atomically, and scope AI queries.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {completedSelectedIds.length > 0 && (
            <Button asChild>
              <Link href={`/chat?docIds=${encodeURIComponent(completedSelectedIds.join(','))}`}>
                <MessageSquare className="h-4 w-4" strokeWidth={1.75} />
                Chat with Selected ({completedSelectedIds.length})
              </Link>
            </Button>
          )}
          <Button asChild variant="outline">
            <Link href="/chat">
              <MessageSquare className="h-4 w-4 text-indigo-600 dark:text-cyan-300" strokeWidth={1.75} />
              Open AI Chat
            </Link>
          </Button>
        </div>
      </div>

      {/* Drag & Drop Upload Zone */}
      <DocumentDropzone />

      {/* Documents Repository Card */}
      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-slate-200/80 bg-slate-50/70 p-4 lg:flex-row lg:items-center lg:justify-between dark:border-slate-400/12 dark:bg-[#070914]/55">
          <div className="flex items-center gap-2.5">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Uploaded Files
            </h2>
            <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 font-mono text-[11px] font-medium text-indigo-700 dark:border-cyan-400/25 dark:bg-cyan-500/10 dark:text-cyan-300 tabular-nums">
              {totalCount} Total
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 sm:flex-initial">
              <Search
                className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-slate-500"
                strokeWidth={1.75}
              />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search filenames..."
                className="pl-9 w-full sm:w-60 h-9"
              />
            </div>

            <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-400/18 dark:bg-[#060711]/80">
              {(['ALL', 'COMPLETED', 'PROCESSING', 'FAILED'] as StatusFilter[]).map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setStatusFilter(status)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-all cursor-pointer ${
                    statusFilter === status
                      ? 'bg-indigo-50 text-indigo-700 border border-indigo-200 dark:bg-cyan-500/18 dark:text-white dark:border-cyan-400/30 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200 border border-transparent'
                  }`}
                >
                  {status === 'ALL'
                    ? 'All'
                    : status === 'COMPLETED'
                    ? 'Indexed'
                    : status.charAt(0) + status.slice(1).toLowerCase()}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-400/18 dark:bg-[#060711]/80">
              <button
                type="button"
                onClick={() => setViewMode('table')}
                aria-label="Table view"
                title="Table view"
                className={`rounded-lg p-1.5 transition-colors cursor-pointer ${
                  viewMode === 'table'
                    ? 'bg-indigo-50 text-indigo-700 dark:bg-cyan-500/20 dark:text-cyan-200'
                    : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                }`}
              >
                <List className="h-4 w-4" strokeWidth={1.75} />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                aria-label="Grid view"
                title="Grid view"
                className={`rounded-lg p-1.5 transition-colors cursor-pointer ${
                  viewMode === 'grid'
                    ? 'bg-indigo-50 text-indigo-700 dark:bg-cyan-500/20 dark:text-cyan-200'
                    : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                }`}
              >
                <LayoutGrid className="h-4 w-4" strokeWidth={1.75} />
              </button>
            </div>
          </div>
        </div>

        <CardContent className="p-0">
          {isError ? (
            <div className="flex flex-col items-center justify-center p-12 text-center">
              <AlertCircle className="h-8 w-8 text-rose-500 dark:text-rose-400" strokeWidth={1.75} />
              <p className="mt-2.5 text-sm font-semibold text-slate-900 dark:text-slate-100">
                Failed to load documents
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {error instanceof Error ? error.message : 'Please try again.'}
              </p>
              <Button size="sm" variant="outline" className="mt-4" onClick={() => void refetch()}>
                <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.75} />
                Retry
              </Button>
            </div>
          ) : isLoading ? (
            <div className="p-4 space-y-3">
              {Array.from({ length: 4 }).map((_, idx) => (
                <Skeleton key={idx} className="h-14 w-full" />
              ))}
            </div>
          ) : sortedDocuments.length === 0 ? (
            <div className="p-12 text-center">
              <FileText className="mx-auto h-10 w-10 text-slate-300 dark:text-slate-600" strokeWidth={1.5} />
              <p className="mt-3 text-sm font-semibold text-slate-800 dark:text-slate-200">
                No documents found
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {search || statusFilter !== 'ALL'
                  ? 'Try adjusting your search query or status filter.'
                  : 'Drag and drop a PDF, DOCX, or TXT file above to get started.'}
              </p>
            </div>
          ) : viewMode === 'grid' ? (
            <div className="grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-3">
              {sortedDocuments.map((doc) => {
                const isSelected = selectedIds.includes(doc.id);
                return (
                  <div
                    key={doc.id}
                    className={`group rounded-2xl border p-4 transition-all duration-200 flex flex-col justify-between gap-4 ${
                      isSelected
                        ? 'border-indigo-300 bg-indigo-50/70 dark:border-cyan-400/50 dark:bg-cyan-500/10 dark:shadow-[0_8px_24px_rgba(56,189,248,0.12)]'
                        : 'border-slate-200/90 bg-white hover:border-indigo-300 hover:shadow-md dark:border-slate-400/14 dark:bg-[#070914]/70 dark:hover:border-cyan-400/35 hover:-translate-y-0.5'
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <button
                            type="button"
                            onClick={() => toggleSelect(doc.id)}
                            className="text-slate-400 hover:text-indigo-600 dark:hover:text-cyan-300 cursor-pointer"
                            aria-label={`Select ${doc.originalFilename}`}
                          >
                            {isSelected ? (
                              <CheckSquare className="h-4 w-4 text-indigo-600 dark:text-cyan-400" strokeWidth={1.75} />
                            ) : (
                              <Square className="h-4 w-4" strokeWidth={1.75} />
                            )}
                          </button>
                          <FileTypeBadge mimeType={doc.mimeType} />
                        </div>
                        <StatusBadge status={doc.processingStatus} />
                      </div>

                      <Link href={`/documents/view?id=${doc.id}`} className="block">
                        <p className="truncate text-sm font-semibold text-slate-900 group-hover:text-indigo-600 dark:text-slate-100 dark:group-hover:text-cyan-300 transition-colors">
                          {doc.originalFilename}
                        </p>
                        <p className="mt-1 font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                          {formatBytes(doc.fileSize)} ·{' '}
                          {doc.activeVersionNumber > 0 ? `v${doc.activeVersionNumber}` : 'v—'} ·{' '}
                          {doc.pageCount}p · {doc.chunkCount} chunks
                        </p>
                      </Link>

                      {doc.processingError && (
                        <p className="text-xs text-rose-600 dark:text-rose-400 line-clamp-2">
                          {doc.processingError}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-400/10">
                      <span className="font-mono text-[11px] text-slate-400 dark:text-slate-500 tabular-nums">
                        {formatDate(doc.createdAt)}
                      </span>
                      <div className="flex items-center gap-1">
                        {doc.processingStatus === 'COMPLETED' && (
                          <Button size="icon" variant="ghost" className="h-8 w-8" asChild>
                            <Link href={`/chat?docId=${doc.id}`} title="Chat with document">
                              <MessageSquare className="h-3.5 w-3.5 text-indigo-600 dark:text-cyan-300" strokeWidth={1.75} />
                            </Link>
                          </Button>
                        )}
                        <Button size="icon" variant="ghost" className="h-8 w-8" asChild>
                          <Link href={`/documents/view?id=${doc.id}`} title="Inspect document">
                            <Eye className="h-3.5 w-3.5" strokeWidth={1.75} />
                          </Link>
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-8 w-8"
                          onClick={() => setReplaceTarget(doc)}
                          title="Replace version"
                        >
                          <Upload className="h-3.5 w-3.5" strokeWidth={1.75} />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-8 w-8 text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:text-rose-400 dark:hover:bg-rose-500/10 dark:hover:text-rose-300"
                          onClick={() => setDeleteTarget(doc)}
                          title="Delete document"
                        >
                          <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                        </Button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200/80 bg-slate-50/80 dark:border-slate-400/12 dark:bg-[#060711]/65 font-mono text-[10.5px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <tr>
                    <th className="w-10 px-4 py-3">
                      <span className="sr-only">Select</span>
                    </th>
                    <th className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => toggleSort('originalFilename')}
                        className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-200 cursor-pointer"
                      >
                        File Name <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Version</th>
                    <th className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => toggleSort('pageCount')}
                        className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-200 cursor-pointer"
                      >
                        Pages / Chunks <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => toggleSort('fileSize')}
                        className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-200 cursor-pointer"
                      >
                        Size <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => toggleSort('createdAt')}
                        className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-200 cursor-pointer"
                      >
                        Uploaded <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-400/10">
                  {sortedDocuments.map((doc) => {
                    const isSelected = selectedIds.includes(doc.id);
                    return (
                      <tr
                        key={doc.id}
                        className={`transition-colors ${
                          isSelected
                            ? 'bg-indigo-50/70 dark:bg-cyan-500/[0.08]'
                            : 'hover:bg-slate-50/80 dark:hover:bg-white/[0.035]'
                        }`}
                      >
                        <td className="px-4 py-3.5">
                          <button
                            type="button"
                            onClick={() => toggleSelect(doc.id)}
                            className="text-slate-400 hover:text-indigo-600 dark:text-slate-500 dark:hover:text-cyan-300 cursor-pointer"
                            aria-label={`Select ${doc.originalFilename}`}
                          >
                            {isSelected ? (
                              <CheckSquare className="h-4 w-4 text-indigo-600 dark:text-cyan-400" strokeWidth={1.75} />
                            ) : (
                              <Square className="h-4 w-4" strokeWidth={1.75} />
                            )}
                          </button>
                        </td>
                        <td className="px-4 py-3.5">
                          <Link
                            href={`/documents/view?id=${doc.id}`}
                            className="flex items-center gap-3 group"
                          >
                            <FileTypeBadge mimeType={doc.mimeType} />
                            <div className="min-w-0">
                              <p className="truncate font-medium text-slate-900 group-hover:text-indigo-600 dark:text-slate-100 dark:group-hover:text-cyan-300 transition-colors max-w-xs">
                                {doc.originalFilename}
                              </p>
                              {doc.processingError && (
                                <p className="text-xs text-rose-600 dark:text-rose-400 truncate max-w-xs mt-0.5">
                                  {doc.processingError}
                                </p>
                              )}
                            </div>
                          </Link>
                        </td>
                        <td className="px-4 py-3.5">
                          <StatusBadge status={doc.processingStatus} />
                        </td>
                        <td className="px-4 py-3.5 font-mono text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                          {doc.activeVersionNumber > 0 ? `v${doc.activeVersionNumber}` : '—'}
                        </td>
                        <td className="px-4 py-3.5 font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                          {doc.pageCount}p · {doc.chunkCount} chunks
                        </td>
                        <td className="px-4 py-3.5 font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                          {formatBytes(doc.fileSize)}
                        </td>
                        <td className="px-4 py-3.5 font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                          {formatDate(doc.createdAt)}
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex items-center justify-end gap-1">
                            {doc.processingStatus === 'COMPLETED' && (
                              <Button size="sm" variant="ghost" asChild>
                                <Link href={`/chat?docId=${doc.id}`} title="Chat with document">
                                  <MessageSquare
                                    className="h-3.5 w-3.5 text-indigo-600 dark:text-cyan-300"
                                    strokeWidth={1.75}
                                  />
                                </Link>
                              </Button>
                            )}
                            <Button size="sm" variant="ghost" asChild>
                              <Link href={`/documents/view?id=${doc.id}`} title="View document details">
                                <Eye className="h-4 w-4" strokeWidth={1.75} />
                                <span className="sr-only xl:not-sr-only">View</span>
                              </Link>
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => setReplaceTarget(doc)}
                              title="Replace with newer version"
                            >
                              <Upload className="h-4 w-4" strokeWidth={1.75} />
                              <span className="sr-only xl:not-sr-only">Replace</span>
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:text-rose-400 dark:hover:bg-rose-500/10 dark:hover:text-rose-300"
                              onClick={() => setDeleteTarget(doc)}
                              title="Delete document"
                            >
                              <Trash2 className="h-4 w-4" strokeWidth={1.75} />
                              <span className="sr-only xl:not-sr-only">Delete</span>
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Replace Version Dialog */}
      <ReplaceDocumentDialog
        document={replaceTarget}
        open={Boolean(replaceTarget)}
        onOpenChange={(open) => {
          if (!open) setReplaceTarget(null);
        }}
      />

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Document</DialogTitle>
            <DialogDescription>
              Are you sure you want to permanently delete{' '}
              <strong className="text-slate-900 dark:text-slate-100">
                {deleteTarget?.originalFilename}
              </strong>
              ? This removes the stored file, all version records, and all indexed vector
              embeddings.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={deleteMutation.isPending}
              onClick={() => {
                if (deleteTarget) deleteMutation.mutate(deleteTarget.id);
              }}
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
