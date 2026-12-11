'use client';

import React, { useEffect, useState } from 'react';
import { AlertCircle, Loader2 } from 'lucide-react';
import { fetchDocumentBlobUrl } from '@/lib/api';

interface AuthenticatedPdfFrameProps {
  documentId: string;
  page?: number;
  title: string;
  className?: string;
}

/**
 * Loads a PDF through the authenticated API client (Bearer/cookie) and displays it
 * via an object URL so cross-origin <iframe> previews work even when third-party cookies are blocked.
 */
export function AuthenticatedPdfFrame({
  documentId,
  page,
  title,
  className = 'h-[640px] w-full border-0 bg-slate-50 dark:bg-[#060711]',
}: AuthenticatedPdfFrameProps) {
  const [pdfState, setPdfState] = useState<{
    documentId: string;
    blobUrl: string | null;
    error: string | null;
  } | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let createdUrl: string | null = null;

    fetchDocumentBlobUrl(documentId, controller.signal)
      .then((url) => {
        createdUrl = url;
        if (!controller.signal.aborted) {
          setPdfState({ documentId, blobUrl: url, error: null });
        }
      })
      .catch((err) => {
        if (!controller.signal.aborted) {
          setPdfState({
            documentId,
            blobUrl: null,
            error: err instanceof Error ? err.message : 'Unable to load PDF preview.',
          });
        }
      });

    return () => {
      controller.abort();
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [documentId]);

  const isLoading = !pdfState || pdfState.documentId !== documentId;

  if (isLoading) {
    return (
      <div className="flex h-64 items-center justify-center text-slate-500 dark:text-slate-400">
        <Loader2 className="h-5 w-5 animate-spin mr-2 text-indigo-600 dark:text-cyan-400" />
        <span className="text-sm">Loading PDF preview...</span>
      </div>
    );
  }

  if (pdfState.error || !pdfState.blobUrl) {
    return (
      <div className="flex h-64 flex-col items-center justify-center gap-2 p-6 text-center text-slate-500 dark:text-slate-400">
        <AlertCircle className="h-6 w-6 text-rose-500 dark:text-rose-400" strokeWidth={1.75} />
        <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
          {pdfState.error || 'PDF preview unavailable'}
        </p>
      </div>
    );
  }

  const iframeSrc = page && page > 0 ? `${pdfState.blobUrl}#page=${page}` : pdfState.blobUrl;

  return <iframe key={`${documentId}-${page || 1}`} src={iframeSrc} title={title} className={className} />;
}
