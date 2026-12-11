'use client';

import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  Eye,
  FileText,
  Loader2,
  RefreshCw,
  Search,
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

export default function DocumentsPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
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
    onSuccess: async () => {
      toast.success('Document and all associated embeddings deleted');
      setDeleteTarget(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['documents'] }),
        queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] }),
      ]);
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Failed to delete document');
    },
  });

  const documents = data?.documents || [];
  const totalCount = data?.pagination.total ?? documents.length;

  return (
    <div className="mx-auto max-w-6xl p-6 lg:p-8 space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">My Documents</h1>
          <p className="mt-1 text-sm text-slate-500">
            Upload, inspect, replace versions, and manage your indexed knowledge base.
          </p>
        </div>
        <Button asChild variant="outline">
          <Link href="/chat">Ask Questions in AI Chat</Link>
        </Button>
      </div>

      {/* Drag & Drop Upload Zone */}
      <DocumentDropzone />

      {/* Search & Filter Bar */}
      <Card>
        <div className="flex flex-col gap-3 border-b border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-slate-900">Uploaded Files</h2>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
              {totalCount} Total
            </span>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search filenames..."
                className="pl-9 w-full sm:w-64 h-9"
              />
            </div>

            <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-1">
              {(['ALL', 'COMPLETED', 'PROCESSING', 'FAILED'] as StatusFilter[]).map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setStatusFilter(status)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                    statusFilter === status
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {status === 'ALL'
                    ? 'All'
                    : status.charAt(0) + status.slice(1).toLowerCase()}
                </button>
              ))}
            </div>
          </div>
        </div>

        <CardContent className="p-0">
          {isError ? (
            <div className="flex flex-col items-center justify-center p-10 text-center">
              <AlertCircle className="h-8 w-8 text-red-500" />
              <p className="mt-2 text-sm font-semibold text-slate-900">Failed to load documents</p>
              <p className="mt-1 text-xs text-slate-500">
                {error instanceof Error ? error.message : 'Please try again.'}
              </p>
              <Button size="sm" variant="outline" className="mt-4" onClick={() => void refetch()}>
                <RefreshCw className="h-3.5 w-3.5" />
                Retry
              </Button>
            </div>
          ) : isLoading ? (
            <div className="p-4 space-y-3">
              {Array.from({ length: 4 }).map((_, idx) => (
                <Skeleton key={idx} className="h-14 w-full" />
              ))}
            </div>
          ) : documents.length === 0 ? (
            <div className="p-12 text-center">
              <FileText className="mx-auto h-10 w-10 text-slate-300" />
              <p className="mt-3 text-sm font-semibold text-slate-800">No documents found</p>
              <p className="mt-1 text-xs text-slate-500">
                {search || statusFilter !== 'ALL'
                  ? 'Try adjusting your search query or status filter.'
                  : 'Drag and drop a PDF, DOCX, or TXT file above to get started.'}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-500">
                  <tr>
                    <th className="px-4 py-3">File Name</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Version</th>
                    <th className="px-4 py-3">Pages / Chunks</th>
                    <th className="px-4 py-3">Upload Date</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {documents.map((doc) => (
                    <tr key={doc.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-4 py-3.5">
                        <Link
                          href={`/documents/${doc.id}`}
                          className="flex items-center gap-3 group"
                        >
                          <FileTypeBadge mimeType={doc.mimeType} />
                          <div className="min-w-0">
                            <p className="truncate font-medium text-slate-900 group-hover:text-blue-600 max-w-xs">
                              {doc.originalFilename}
                            </p>
                            <p className="text-xs text-slate-500">{formatBytes(doc.fileSize)}</p>
                            {doc.processingError && (
                              <p className="text-xs text-red-600 truncate max-w-xs">
                                {doc.processingError}
                              </p>
                            )}
                          </div>
                        </Link>
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusBadge status={doc.processingStatus} />
                      </td>
                      <td className="px-4 py-3.5 text-slate-600">
                        {doc.activeVersionNumber > 0 ? `v${doc.activeVersionNumber}` : '—'}
                      </td>
                      <td className="px-4 py-3.5 text-slate-600">
                        {doc.pageCount} pages · {doc.chunkCount} chunks
                      </td>
                      <td className="px-4 py-3.5 text-slate-500">{formatDate(doc.createdAt)}</td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center justify-end gap-1.5">
                          <Button size="sm" variant="ghost" asChild>
                            <Link href={`/documents/${doc.id}`} title="View document details">
                              <Eye className="h-4 w-4" />
                              <span className="sr-only sm:not-sr-only">View</span>
                            </Link>
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setReplaceTarget(doc)}
                            title="Replace with newer version"
                          >
                            <Upload className="h-4 w-4" />
                            <span className="sr-only sm:not-sr-only">Replace</span>
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="text-red-600 hover:bg-red-50 hover:text-red-700"
                            onClick={() => setDeleteTarget(doc)}
                            title="Delete document"
                          >
                            <Trash2 className="h-4 w-4" />
                            <span className="sr-only sm:not-sr-only">Delete</span>
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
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
              <strong>{deleteTarget?.originalFilename}</strong>? This will remove the stored file,
              all version records, and all indexed vector embeddings.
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
