'use client';

import React from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { DocumentDropzone } from '@/features/documents/DocumentDropzone';
import { DocumentDto } from '@/types/api';

interface ReplaceDocumentDialogProps {
  document: DocumentDto | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ReplaceDocumentDialog({
  document,
  open,
  onOpenChange,
}: ReplaceDocumentDialogProps) {
  if (!document) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Replace Document Version</DialogTitle>
          <DialogDescription>
            Upload a newer version for{' '}
            <strong className="text-slate-900 dark:text-slate-100">
              {document.originalFilename}
            </strong>{' '}
            (currently v{document.activeVersionNumber}). The previous active version stays live if
            processing fails, and obsolete embeddings are removed automatically once the new version
            activates.
          </DialogDescription>
        </DialogHeader>
        <div className="mt-4">
          <DocumentDropzone
            compact
            replaceDocumentId={document.id}
            onSuccess={() => onOpenChange(false)}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
