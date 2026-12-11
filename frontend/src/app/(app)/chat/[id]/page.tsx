'use client';

import React from 'react';
import { useParams } from 'next/navigation';
import { ChatWorkspace } from '@/features/chat/ChatWorkspace';

export default function ConversationChatPage() {
  const params = useParams<{ id: string }>();
  return <ChatWorkspace initialConversationId={params.id} />;
}
