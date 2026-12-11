'use client';

import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FileText,
  Loader2,
  X,
} from 'lucide-react';
import Link from 'next/link';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { apiFetch, getDocumentFileUrl } from '@/lib/api';
import { CitationDto, DocumentDto, DocumentPageDto } from '@/types/api';

interface DocumentViewerPanelProps {
  citation: CitationDto;
  onClose: () => void;
}

export function DocumentViewerPanel({ citation, onClose }: DocumentViewerPanelProps) {
  const [page, setPage] = useState(citation.pageNumber || 1);
  const [mode, setMode] = useState<'passage' | 'pdf'>('passage');

  const { data, isLoading } = useQuery({
    queryKey: ['document-pages', citation.documentId],
    queryFn: async () => {
      const res = await apiFetch<{ document: DocumentDto; pages: DocumentPageDto[] }>(
        `/documents/${citation.documentId}/pages`
      );
      return res.data;
    },
  });

  const doc = data?.document;
  const pages = data?.pages || [];
  const totalPages = doc?.pageCount || pages.length || 1;
  const currentPageData = pages.find((p) => p.pageNumber === page);
  const isPdf = doc?.mimeType === 'application/pdf';

  return (
    <aside className="flex h-full w-full lg:w-[460px] xl:w-[520px] shrink-0 flex-col border-l border-slate-200 bg-white">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
        <div className="flex items-center gap-2 min-w-0">
          <FileText className="h-4 w-4 shrink-0 text-blue-600" />
          <span className="truncate text-sm font-semibold text-slate-900">
            {citation.documentName}
          </span>
        </div>
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" asChild title="Open document details">
            <Link
              href={`/documents/${citation.documentId}?page=${page}&highlight=${encodeURIComponent(
                citation.snippet.slice(0, 80)
              )}`}
            >
              <ExternalLink className="h-4 w-4" />
            </Link>
          </Button>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close document viewer">
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Controls Bar */}
      <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-2">
        <div className="flex items-center gap-1.5">
          <Button
            size="icon"
            variant="outline"
            className="h-7 w-7"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            aria-label="Previous page"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </Button>
          <span className="px-2 text-xs font-medium text-slate-700">
            {page} / {totalPages}
          </span>
          <Button
            size="icon"
            variant="outline"
            className="h-7 w-7"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            aria-label="Next page"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </Button>
        </div>

        {isPdf && (
          <div className="flex items-center rounded-md border border-slate-200 bg-white p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setMode('passage')}
              className={`rounded px-2 py-1 font-medium cursor-pointer ${
                mode === 'passage' ? 'bg-blue-50 text-blue-700' : 'text-slate-600'
              }`}
            >
              Highlighted Page
            </button>
            <button
              type="button"
              onClick={() => setMode('pdf')}
              className={`rounded px-2 py-1 font-medium cursor-pointer ${
                mode === 'pdf' ? 'bg-blue-50 text-blue-700' : 'text-slate-600'
              }`}
            >
              PDF File
            </button>
          </div>
        )}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto">
        {isLoading ? (
          <div className="flex h-64 items-center justify-center text-slate-400">
            <Loader2 className="h-5 w-5 animate-spin mr-2" />
            <span className="text-sm">Loading source page...</span>
          </div>
        ) : mode === 'pdf' && isPdf ? (
          <iframe
            key={`${citation.documentId}-${page}`}
            src={getDocumentFileUrl(citation.documentId, page)}
            title={citation.documentName}
            className="h-full min-h-[500px] w-full border-0"
          />
        ) : (
          <div className="p-4 space-y-4">
            <div className="rounded-lg border border-amber-200 bg-amber-50/90 p-3.5 text-xs text-amber-950 space-y-1">
              <div className="flex items-center justify-between font-semibold">
                <span>Citation [{citation.index}] · Page {citation.pageNumber}</span>
                <span>Chunk #{citation.chunkIndex + 1}</span>
              </div>
              <p className="leading-relaxed text-amber-900">{citation.snippet}</p>
            </div>

            {currentPageData ? (
              <div className="space-y-3">
                {currentPageData.chunks.map((chunk) => {
                  const isTarget = chunk.id === citation.chunkId || chunk.chunkIndex === citation.chunkIndex;
                  return (
                    <div
                      key={chunk.id}
                      className={`rounded-lg border p-3.5 text-xs leading-relaxed ${
                        isTarget
                          ? 'border-amber-400 bg-amber-50/70 ring-1 ring-amber-300'
                          : 'border-slate-200 bg-white'
                      }`}
                    >
                      <div className="mb-1.5 flex items-center justify-between text-[11px] text-slate-400">
                        <span>
                          Chunk #{chunk.chunkIndex + 1}
                          {chunk.sectionTitle ? ` · ${chunk.sectionTitle}` : ''}
                        </span>
                        {chunk.hasTable && <Badge variant="secondary">Table</Badge>}
                      </div>
                      <div className="prose prose-xs max-w-none prose-slate">
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>{chunk.content}</ReactMarkdown>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-slate-500 text-center py-8">
                No extracted chunks found for page {page}.
              </p>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
