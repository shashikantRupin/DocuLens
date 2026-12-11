'use client';

import React, { useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { AlertCircle, CheckCircle2, FileUp, Loader2 } from 'lucide-react';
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
          'relative flex flex-col items-center justify-center rounded-xl border-2 border-dashed text-center transition-all cursor-pointer select-none',
          compact ? 'px-5 py-6' : 'px-6 py-10',
          isDragging
            ? 'border-blue-600 bg-blue-50/70'
            : 'border-slate-300 bg-white hover:border-blue-400 hover:bg-slate-50/60',
          uploading && 'pointer-events-none opacity-80'
        )}
      >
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
          <div className="w-full max-w-sm space-y-3">
            <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-blue-50 text-blue-600">
              <Loader2 className="h-5 w-5 animate-spin" />
            </div>
            <div>
              <p className="text-sm font-medium text-slate-900 truncate">{selectedName}</p>
              <p className="text-xs text-slate-500 mt-0.5">
                {progress < 100
                  ? `Uploading (${progress}%)...`
                  : 'Extracting text, tables & generating embeddings...'}
              </p>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full bg-blue-600 transition-all duration-200"
                style={{ width: `${Math.max(8, progress)}%` }}
              />
            </div>
          </div>
        ) : (
          <>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-600 mb-3">
              <FileUp className="h-5 w-5" />
            </div>
            <p className="text-sm font-medium text-slate-800">
              <span className="text-blue-600 font-semibold">Click here</span> to upload your file or
              drag and drop
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Supported formats: PDF, DOCX, TXT (max 15 MB)
            </p>
            {replaceDocumentId && (
              <Button type="button" size="sm" variant="outline" className="mt-3">
                Select Replacement File
              </Button>
            )}
          </>
        )}
      </div>

      {errorMsg && (
        <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {!uploading && !errorMsg && selectedName && (
        <div className="flex items-center gap-2 text-xs text-emerald-700">
          <CheckCircle2 className="h-3.5 w-3.5" />
          <span>Last uploaded: {selectedName}</span>
        </div>
      )}
    </div>
  );
}
