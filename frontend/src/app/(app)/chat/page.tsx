'use client';

import React, { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { ChatWorkspace } from '@/features/chat/ChatWorkspace';

function ChatPageInner() {
  const searchParams = useSearchParams();
  const docId = searchParams.get('docId') || undefined;
  const docIdsParam = searchParams.get('docIds') || '';
  const initialDocIds = docIdsParam
    ? docIdsParam
        .split(',')
        .map((id) => id.trim())
        .filter(Boolean)
    : undefined;

  return <ChatWorkspace initialDocId={docId} initialDocIds={initialDocIds} />;
}

export default function ChatPage() {
  return (
    <Suspense fallback={<div className="p-8" />}>
      <ChatPageInner />
    </Suspense>
  );
}
