import { CheckCircle2, Clock, FileText, Loader2, XCircle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { getFileTypeLabel } from '@/lib/utils';
import { ProcessingStatus } from '@/types/api';

export function StatusBadge({ status }: { status: ProcessingStatus }) {
  switch (status) {
    case 'COMPLETED':
      return (
        <Badge variant="success">
          <CheckCircle2 className="h-3 w-3" />
          Completed
        </Badge>
      );
    case 'PROCESSING':
      return (
        <Badge variant="default">
          <Loader2 className="h-3 w-3 animate-spin" />
          Processing
        </Badge>
      );
    case 'UPLOADED':
      return (
        <Badge variant="warning">
          <Clock className="h-3 w-3" />
          Uploaded
        </Badge>
      );
    case 'FAILED':
      return (
        <Badge variant="destructive">
          <XCircle className="h-3 w-3" />
          Failed
        </Badge>
      );
  }
}

export function FileTypeBadge({ mimeType }: { mimeType: string }) {
  const label = getFileTypeLabel(mimeType);
  const colorClass =
    label === 'PDF'
      ? 'bg-red-50 text-red-600 border-red-200'
      : label === 'DOCX'
      ? 'bg-blue-50 text-blue-600 border-blue-200'
      : 'bg-slate-100 text-slate-600 border-slate-200';

  return (
    <div
      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border text-[10px] font-bold ${colorClass}`}
    >
      <div className="flex flex-col items-center leading-none">
        <FileText className="h-3.5 w-3.5 mb-0.5" />
        <span>{label}</span>
      </div>
    </div>
  );
}
