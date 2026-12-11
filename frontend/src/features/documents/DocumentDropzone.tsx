'use client';

import React, { useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { AlertCircle, CheckCircle2, CloudUpload, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { uploadFileWithProgress } from '@/lib/api';
import { cn, formatBytes } from '@/lib/utils';
import { DocumentDto } from '@/types/api';

const MAX_BYTES = 15 * 1024 * 1024;
const ALLOWED_EXTS = ['.pdf', '.docx', '.txt'];

interface DocumentDropzoneProps {
  replaceDocumentId?: string;
  onSuccess?: (doc: DocumentDto) => void;
  compact?: boolean;
}

export function DocumentDropzone({
  replaceDocumentId,
  onSuccess,
  compact = false,
}: DocumentDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const queryClient = useQueryClient();

  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [selectedName, setSelectedName] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const validateClientFile = (file: File): string | null => {
    const lower = file.name.toLowerCase();
    const validExt = ALLOWED_EXTS.some((ext) => lower.endsWith(ext));
    if (!validExt) {
      return 'Unsupported file type. Please upload a PDF, DOCX, or TXT file.';
    }
    if (file.size === 0) {
      return 'The selected file is empty.';
    }
    if (file.size > MAX_BYTES) {
      return `File exceeds the ${formatBytes(MAX_BYTES)} maximum size.`;
    }
    return null;
  };

  const handleFile = async (file: File) => {
    const validationErr = validateClientFile(file);
    if (validationErr) {
      setErrorMsg(validationErr);
      toast.error(validationErr);
      return;
    }

    setErrorMsg(null);
    setSelectedName(file.name);
    setUploading(true);
    setProgress(0);

    try {
      const endpoint = replaceDocumentId
        ? `/documents/${replaceDocumentId}/replace`
        : '/documents/upload';

      const res = await uploadFileWithProgress<{ document: DocumentDto }>(
        endpoint,
        file,
        (pct) => setProgress(pct)
      );

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['documents'] }),
        queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] }),
        queryClient.invalidateQueries({ queryKey: ['command-documents'] }),
        ...(replaceDocumentId
          ? [
              queryClient.invalidateQueries({ queryKey: ['document', replaceDocumentId] }),
              queryClient.invalidateQueries({ queryKey: ['document-versions', replaceDocumentId] }),
              queryClient.invalidateQueries({ queryKey: ['document-pages', replaceDocumentId] }),
            ]
          : []),
      ]);

      const doc = res.data.document;
      if (doc.processingStatus === 'FAILED') {
        const msg = doc.processingError || 'Document uploaded but processing failed.';
        setErrorMsg(msg);
        toast.error(msg);
      } else {
        toast.success(
          replaceDocumentId
            ? `Replaced with v${doc.activeVersionNumber} (${doc.chunkCount} chunks indexed)`
            : `${doc.originalFilename} indexed (${doc.chunkCount} chunks)`
        );
      }

      onSuccess?.(doc);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Upload failed';
      setErrorMsg(message);
      toast.error(message);
    } finally {
      setUploading(false);
      setProgress(0);
      if (inputRef.current) {
        inputRef.current.value = '';
      }
    }
  };

  return (
    <div className="space-y-3">
      <div
        role="button"
        tabIndex={0}
        onClick={() => !uploading && inputRef.current?.click()}
        onKeyDown={(e) => {
          if ((e.key === 'Enter' || e.key === ' ') && !uploading) {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragOver={(e) => {
          e.preventDefault();
          if (!uploading) setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          if (uploading) return;
          const file = e.dataTransfer.files?.[0];
          if (file) void handleFile(file);
        }}
        className={cn(
          'group relative overflow-hidden flex flex-col items-center justify-center rounded-2xl border border-dashed text-center transition-all duration-200 cursor-pointer select-none',
          compact ? 'px-5 py-7' : 'px-6 py-10',
          isDragging
            ? 'border-indigo-500 bg-indigo-50/80 shadow-[0_0_30px_rgba(79,70,229,0.16)] dark:border-cyan-400 dark:bg-cyan-500/12 dark:shadow-[0_0_40px_rgba(56,189,248,0.25)] scale-[1.005]'
            : 'border-indigo-200/90 bg-white/85 hover:border-indigo-400 hover:bg-indigo-50/30 shadow-[0_1px_2px_rgba(15,23,42,0.03),0_8px_24px_-8px_rgba(79,70,229,0.06)] dark:border-slate-400/25 dark:bg-[#090B17] dark:bg-gradient-to-b dark:from-[#0E1124]/85 dark:to-[#090B17]/90 dark:hover:border-cyan-400/45 dark:hover:shadow-[0_12px_36px_-10px_rgba(56,189,248,0.16)]',
          uploading && 'pointer-events-none opacity-95'
        )}
      >
        <div className="pointer-events-none absolute -top-20 left-1/2 -translate-x-1/2 h-40 w-80 rounded-full bg-gradient-to-r from-indigo-400/12 via-violet-400/12 to-sky-400/12 dark:from-indigo-500/15 dark:via-cyan-400/15 dark:to-violet-500/15 blur-2xl opacity-70 group-hover:opacity-100 transition-opacity" />

        <input
          ref={inputRef}
          type="file"
          accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void handleFile(file);
          }}
        />

        {uploading ? (
          <div className="relative z-10 w-full max-w-sm space-y-3">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-600 dark:bg-cyan-500/15 dark:border-cyan-400/30 dark:text-cyan-300 dark:shadow-[0_0_24px_rgba(56,189,248,0.28)]">
              <Loader2 className="h-5 w-5 animate-spin" strokeWidth={2} />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                {selectedName}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {progress < 100
                  ? `Uploading (${progress}%)...`
                  : 'Parsing pages, reconstructing tables & generating vector embeddings...'}
              </p>
            </div>
            <div className="relative h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-900 border border-slate-200 dark:border-slate-400/20">
              <div
                className="h-full rounded-full bg-gradient-to-r from-indigo-600 via-violet-600 to-indigo-500 dark:from-indigo-500 dark:via-violet-500 dark:to-cyan-400 transition-all duration-200"
                style={{ width: `${Math.max(10, progress)}%` }}
              />
            </div>
          </div>
        ) : (
          <div className="relative z-10 flex flex-col items-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 via-violet-600 to-indigo-500 text-white shadow-[0_8px_22px_rgba(79,70,229,0.28)] dark:from-indigo-500/20 dark:via-violet-500/15 dark:to-cyan-500/20 dark:border dark:border-cyan-400/25 dark:text-cyan-300 mb-3.5 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.1)] group-hover:scale-105 transition-all">
              <CloudUpload className="h-5 w-5" strokeWidth={1.75} />
            </div>
            <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
              <span className="text-indigo-600 font-semibold group-hover:text-indigo-700 dark:text-cyan-300 dark:group-hover:text-cyan-200 transition-colors">
                Click to upload
              </span>{' '}
              or drag and drop your document
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Text is extracted per page, chunked, and isolated to your private vector index
            </p>
            <div className="mt-3.5 flex flex-wrap items-center justify-center gap-1.5">
              <span className="rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 font-mono text-[10px] font-medium tracking-wider text-rose-700 dark:border-rose-400/25 dark:bg-rose-500/10 dark:text-rose-300">
                PDF
              </span>
              <span className="rounded-md border border-sky-200 bg-sky-50 px-2 py-0.5 font-mono text-[10px] font-medium tracking-wider text-sky-700 dark:border-cyan-400/25 dark:bg-cyan-500/10 dark:text-cyan-300">
                DOCX
              </span>
              <span className="rounded-md border border-violet-200 bg-violet-50 px-2 py-0.5 font-mono text-[10px] font-medium tracking-wider text-violet-700 dark:border-violet-400/25 dark:bg-violet-500/10 dark:text-violet-300">
                TXT
              </span>
              <span className="font-mono text-[10px] text-slate-400 dark:text-slate-500 ml-1">
                Max 15 MB
              </span>
            </div>
            {replaceDocumentId && (
              <Button type="button" size="sm" variant="outline" className="mt-4">
                Select Replacement File
              </Button>
            )}
          </div>
        )}
      </div>

      {errorMsg && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700 dark:border-rose-500/25 dark:bg-rose-500/10 dark:text-rose-300">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-500 dark:text-rose-400" strokeWidth={1.75} />
          <span>{errorMsg}</span>
        </div>
      )}

      {!uploading && !errorMsg && selectedName && (
        <div className="flex items-center gap-2 text-xs text-emerald-700 dark:text-emerald-300">
          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" strokeWidth={1.75} />
          <span>Last uploaded: {selectedName}</span>
        </div>
      )}
    </div>
  );
}
