import { Clock, FileText, Loader2, XCircle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { getFileTypeLabel } from '@/lib/utils';
import { ProcessingStatus } from '@/types/api';

export function StatusBadge({ status }: { status: ProcessingStatus }) {
  switch (status) {
    case 'COMPLETED':
      return (
        <Badge variant="success">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400 dark:shadow-[0_0_6px_rgba(52,211,153,0.8)]" />
          Indexed
        </Badge>
      );
    case 'PROCESSING':
      return (
        <Badge variant="blue">
          <Loader2 className="h-3 w-3 animate-spin" strokeWidth={2} />
          Processing
        </Badge>
      );
    case 'UPLOADED':
      return (
        <Badge variant="warning">
          <Clock className="h-3 w-3" strokeWidth={2} />
          Uploaded
        </Badge>
      );
    case 'FAILED':
      return (
        <Badge variant="destructive">
          <XCircle className="h-3 w-3" strokeWidth={2} />
          Failed
        </Badge>
      );
  }
}

export function FileTypeBadge({ mimeType }: { mimeType: string }) {
  const label = getFileTypeLabel(mimeType);
  const colorClass =
    label === 'PDF'
      ? 'bg-rose-50 text-rose-600 border-rose-200 dark:bg-transparent dark:bg-gradient-to-br dark:from-rose-500/18 dark:to-orange-500/10 dark:text-rose-300 dark:border-rose-400/25 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]'
      : label === 'DOCX'
      ? 'bg-sky-50 text-sky-600 border-sky-200 dark:bg-transparent dark:bg-gradient-to-br dark:from-cyan-500/18 dark:to-blue-500/10 dark:text-cyan-300 dark:border-cyan-400/25 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]'
      : 'bg-violet-50 text-violet-600 border-violet-200 dark:bg-transparent dark:bg-gradient-to-br dark:from-violet-500/18 dark:to-indigo-500/10 dark:text-violet-300 dark:border-violet-400/25 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]';

  return (
    <div
      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border font-mono text-[9px] font-semibold tracking-wider ${colorClass}`}
    >
      <div className="flex flex-col items-center leading-none">
        <FileText className="h-3.5 w-3.5 mb-0.5" strokeWidth={1.75} />
        <span>{label}</span>
      </div>
    </div>
  );
}
