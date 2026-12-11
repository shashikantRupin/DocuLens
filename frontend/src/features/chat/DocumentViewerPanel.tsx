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
import { AuthenticatedPdfFrame } from '@/features/documents/AuthenticatedPdfFrame';
import { apiFetch } from '@/lib/api';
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
    <aside className="fixed inset-y-0 right-0 z-40 flex h-full w-full sm:w-[440px] lg:static lg:z-auto lg:w-[440px] xl:w-[500px] shrink-0 flex-col border-l border-slate-200/85 bg-white/98 dark:border-slate-400/15 dark:bg-[#0A0C1B]/95 backdrop-blur-2xl shadow-2xl lg:shadow-none">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 border-b border-slate-200/80 bg-slate-50/80 px-4 py-3 dark:border-slate-400/12 dark:bg-[#060711]/75">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-50 border border-amber-200 text-amber-600 dark:bg-amber-500/12 dark:border-amber-400/25 dark:text-amber-300">
            <FileText className="h-3.5 w-3.5" strokeWidth={1.75} />
          </div>
          <span className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
            {citation.documentName}
          </span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <Button variant="ghost" size="icon" className="h-8 w-8" asChild title="Open document details">
            <Link
              href={`/documents/view?id=${citation.documentId}&page=${page}&highlight=${encodeURIComponent(
                citation.snippet.slice(0, 80)
              )}`}
            >
              <ExternalLink className="h-4 w-4" strokeWidth={1.75} />
            </Link>
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={onClose}
            aria-label="Close document viewer"
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </Button>
        </div>
      </div>

      {/* Controls Bar */}
      <div className="flex items-center justify-between border-b border-slate-200/70 bg-white px-4 py-2 dark:border-slate-400/10 dark:bg-[#070914]/55">
        <div className="flex items-center gap-1.5">
          <Button
            size="icon"
            variant="outline"
            className="h-7 w-7"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            aria-label="Previous page"
          >
            <ChevronLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
          </Button>
          <span className="px-2 font-mono text-xs font-medium text-slate-600 dark:text-slate-300 tabular-nums">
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
            <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.75} />
          </Button>
        </div>

        {isPdf && (
          <div className="flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs dark:border-slate-400/20 dark:bg-[#060711]/85">
            <button
              type="button"
              onClick={() => setMode('passage')}
              className={`rounded-md px-2 py-1 font-medium transition-colors cursor-pointer ${
                mode === 'passage'
                  ? 'bg-white text-indigo-700 shadow-2xs dark:bg-cyan-500/20 dark:text-cyan-200'
                  : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              Highlighted Page
            </button>
            <button
              type="button"
              onClick={() => setMode('pdf')}
              className={`rounded-md px-2 py-1 font-medium transition-colors cursor-pointer ${
                mode === 'pdf'
                  ? 'bg-white text-indigo-700 shadow-2xs dark:bg-cyan-500/20 dark:text-cyan-200'
                  : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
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
          <div className="flex h-64 items-center justify-center text-slate-500 dark:text-slate-400">
            <Loader2 className="h-5 w-5 animate-spin mr-2 text-indigo-600 dark:text-cyan-400" />
            <span className="text-sm">Loading source page...</span>
          </div>
        ) : mode === 'pdf' && isPdf ? (
          <AuthenticatedPdfFrame
            documentId={citation.documentId}
            page={page}
            title={citation.documentName}
            className="h-full min-h-[500px] w-full border-0 bg-slate-50 dark:bg-[#060711]"
          />
        ) : (
          <div className="p-4 space-y-4">
            <div className="rounded-xl border border-amber-200 bg-amber-50/90 p-3.5 text-xs space-y-1.5 dark:border-amber-400/30 dark:bg-amber-500/10 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
              <div className="flex items-center justify-between font-mono text-[11px] font-semibold text-amber-800 dark:text-amber-200 tabular-nums">
                <span>
                  Citation [{citation.index}] · Page {citation.pageNumber}
                </span>
                <span>
                  Chunk #{citation.chunkIndex + 1}
                  {Number.isFinite(citation.score) && citation.score > 0
                    ? ` · ${Math.round(citation.score * 100)}% match`
                    : ''}
                </span>
              </div>
              <p className="leading-relaxed text-amber-950 dark:text-amber-100/90">
                {citation.snippet}
              </p>
            </div>

            {currentPageData ? (
              <div className="space-y-3">
                {currentPageData.chunks.map((chunk) => {
                  const isTarget =
                    chunk.id === citation.chunkId || chunk.chunkIndex === citation.chunkIndex;
                  return (
                    <div
                      key={chunk.id}
                      className={`rounded-xl border p-3.5 text-xs leading-relaxed transition-colors ${
                        isTarget
                          ? 'border-amber-300 bg-amber-50/70 ring-1 ring-amber-200 dark:border-amber-400/45 dark:bg-amber-500/[0.08] dark:ring-amber-400/25'
                          : 'border-slate-200/85 bg-slate-50/50 dark:border-slate-400/14 dark:bg-[#070914]/70'
                      }`}
                    >
                      <div className="mb-2 flex items-center justify-between font-mono text-[11px] text-slate-400">
                        <span>
                          Chunk #{chunk.chunkIndex + 1}
                          {chunk.sectionTitle ? ` · ${chunk.sectionTitle}` : ''}
                        </span>
                        {chunk.hasTable && <Badge variant="blue">Table</Badge>}
                      </div>
                      <div className="prose-dark text-xs">
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>{chunk.content}</ReactMarkdown>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-slate-500 dark:text-slate-400 text-center py-8">
                No extracted chunks found for page {page}.
              </p>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
