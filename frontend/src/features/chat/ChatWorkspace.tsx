'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  FileText,
  Filter,
  Loader2,
  MessageSquare,
  MessageSquarePlus,
  PanelLeftOpen,
  Pencil,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { DocumentViewerPanel } from '@/features/chat/DocumentViewerPanel';
import { apiFetch } from '@/lib/api';
import { formatRelativeTime } from '@/lib/utils';
import {
  CitationDto,
  ConversationDto,
  DocumentDto,
  MessageDto,
} from '@/types/api';

interface ChatWorkspaceProps {
  initialConversationId?: string;
  initialDocId?: string;
  initialDocIds?: string[];
}

const STARTER_PROMPTS = [
  'Summarize the main topics, key takeaways, and highlights in my uploaded documents.',
  'List all important dates, numbers, metrics, or milestones mentioned.',
  'Extract any structured tables, schedules, or lists from these documents.',
];

export function ChatWorkspace({
  initialConversationId,
  initialDocId,
  initialDocIds,
}: ChatWorkspaceProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const docPickerRef = useRef<HTMLDivElement>(null);

  const [overrideConv, setOverrideConv] = useState<{
    baseInitialId: string | undefined;
    value: string | null;
  } | null>(null);
  const activeConversationId =
    overrideConv && overrideConv.baseInitialId === initialConversationId
      ? overrideConv.value ?? undefined
      : initialConversationId;
  const [manualDocIds, setManualDocIds] = useState<string[] | null>(null);
  const [showDocPicker, setShowDocPicker] = useState(false);
  const [mobileThreadsOpen, setMobileThreadsOpen] = useState(false);
  const [question, setQuestion] = useState('');
  const [pendingQuestion, setPendingQuestion] = useState<string | null>(null);
  const [lastFailedQuestion, setLastFailedQuestion] = useState<string | null>(null);
  const [activeCitation, setActiveCitation] = useState<CitationDto | null>(null);
  const [editingConvId, setEditingConvId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');

  const { data: docsData } = useQuery({
    queryKey: ['documents', 'completed-for-chat'],
    queryFn: async () => {
      const res = await apiFetch<{ documents: DocumentDto[] }>(
        '/documents?status=COMPLETED&limit=100'
      );
      return res.data.documents;
    },
  });

  const { data: conversationsData, isLoading: convsLoading } = useQuery({
    queryKey: ['conversations'],
    queryFn: async () => {
      const res = await apiFetch<{ conversations: ConversationDto[] }>('/conversations?limit=50');
      return res.data.conversations;
    },
  });

  const {
    data: threadData,
    isLoading: threadLoading,
    isError: threadError,
  } = useQuery({
    queryKey: ['conversation', activeConversationId],
    enabled: Boolean(activeConversationId),
    queryFn: async () => {
      const res = await apiFetch<{
        conversation: ConversationDto;
        messages: MessageDto[];
      }>(`/conversations/${activeConversationId}`);
      return res.data;
    },
  });

  const defaultDocScope =
    initialDocIds && initialDocIds.length > 0
      ? initialDocIds
      : initialDocId
      ? [initialDocId]
      : threadData?.conversation.documentIds ?? [];

  const selectedDocIds = manualDocIds ?? defaultDocScope;

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [threadData?.messages.length, pendingQuestion]);

  useEffect(() => {
    if (!showDocPicker) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (docPickerRef.current && !docPickerRef.current.contains(e.target as Node)) {
        setShowDocPicker(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, [showDocPicker]);

  const askMutation = useMutation({
    mutationFn: async (promptText: string) => {
      const res = await apiFetch<{
        conversation: ConversationDto;
        userMessage: MessageDto;
        assistantMessage: MessageDto;
      }>('/chat', {
        method: 'POST',
        body: JSON.stringify({
          question: promptText,
          ...(activeConversationId ? { conversationId: activeConversationId } : {}),
          ...(selectedDocIds.length > 0 ? { documentIds: selectedDocIds } : {}),
        }),
      });
      return res.data;
    },
    onMutate: (promptText) => {
      setPendingQuestion(promptText);
      setLastFailedQuestion(null);
    },
    onSuccess: async (result) => {
      setPendingQuestion(null);
      setQuestion('');

      const isNew = !activeConversationId;
      setOverrideConv({ baseInitialId: initialConversationId, value: result.conversation.id });

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['conversations'] }),
        queryClient.invalidateQueries({ queryKey: ['conversation', result.conversation.id] }),
        queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] }),
        queryClient.invalidateQueries({ queryKey: ['command-conversations'] }),
      ]);

      if (isNew) {
        router.replace(`/chat?id=${result.conversation.id}`);
      }
    },
    onError: (err, promptText) => {
      setPendingQuestion(null);
      setLastFailedQuestion(promptText);
      toast.error(err instanceof Error ? err.message : 'Failed to generate answer');
    },
  });

  const renameMutation = useMutation({
    mutationFn: async ({ id, title }: { id: string; title: string }) => {
      await apiFetch(`/conversations/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ title }),
      });
    },
    onSuccess: async () => {
      setEditingConvId(null);
      await queryClient.invalidateQueries({ queryKey: ['conversations'] });
      if (activeConversationId) {
        await queryClient.invalidateQueries({ queryKey: ['conversation', activeConversationId] });
      }
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Failed to rename conversation');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiFetch(`/conversations/${id}`, { method: 'DELETE' });
      return id;
    },
    onSuccess: async (deletedId) => {
      toast.success('Conversation deleted');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['conversations'] }),
        queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] }),
        queryClient.invalidateQueries({ queryKey: ['command-conversations'] }),
      ]);
      if (activeConversationId === deletedId) {
        setOverrideConv({ baseInitialId: initialConversationId, value: null });
        setManualDocIds(null);
        setActiveCitation(null);
        router.push('/chat');
      }
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Failed to delete conversation');
    },
  });

  const handleSend = (text = question) => {
    const trimmed = text.trim();
    if (!trimmed || askMutation.isPending) return;
    askMutation.mutate(trimmed);
  };

  const toggleDocSelection = (docId: string) => {
    setManualDocIds((prev) => {
      const current = prev ?? selectedDocIds;
      return current.includes(docId)
        ? current.filter((id) => id !== docId)
        : [...current, docId];
    });
  };

  const completedDocs = docsData || [];
  const conversations = conversationsData || [];
  const messages = threadData?.messages || [];
  const selectedDocsMeta = completedDocs.filter((d) => selectedDocIds.includes(d.id));

  const resetToNewChat = () => {
    setOverrideConv({ baseInitialId: initialConversationId, value: null });
    setManualDocIds(null);
    setActiveCitation(null);
    setLastFailedQuestion(null);
    setQuestion('');
    setShowDocPicker(false);
    setEditingConvId(null);
    setMobileThreadsOpen(false);
  };

  const renderThreadsSidebar = (isMobileDrawer = false) => (
    <div className="flex h-full w-64 shrink-0 flex-col border-r border-slate-200/80 bg-white/95 dark:border-slate-400/12 dark:bg-[#090B18]/85 backdrop-blur-2xl">
      <div className="p-3 border-b border-slate-200/70 dark:border-slate-400/10 flex items-center gap-2">
        <Button asChild className="flex-1 justify-start" size="sm">
          <Link href="/chat" onClick={resetToNewChat}>
            <MessageSquarePlus className="h-4 w-4" strokeWidth={1.75} />
            New Chat
          </Link>
        </Button>
        {isMobileDrawer && (
          <Button
            size="icon"
            variant="ghost"
            className="h-8 w-8"
            onClick={() => setMobileThreadsOpen(false)}
            aria-label="Close threads"
          >
            <X className="h-4 w-4" />
          </Button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {convsLoading ? (
          <div className="space-y-2 p-2">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-11 w-full" />
            ))}
          </div>
        ) : conversations.length === 0 ? (
          <p className="px-3 py-8 text-center text-xs text-slate-400 dark:text-slate-500">
            No saved conversations yet.
          </p>
        ) : (
          conversations.map((conv) => {
            const isActive = conv.id === activeConversationId;
            const isEditing = editingConvId === conv.id;
            return (
              <div
                key={conv.id}
                className={`group relative flex items-center justify-between gap-1 rounded-xl px-2.5 py-2 text-xs transition-all ${
                  isActive
                    ? 'bg-indigo-50/90 text-indigo-700 border border-indigo-200/80 font-medium dark:bg-transparent dark:bg-gradient-to-r dark:from-indigo-500/20 dark:via-cyan-500/10 dark:to-transparent dark:border-cyan-400/25 dark:text-white'
                    : 'border border-transparent text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/[0.045] dark:hover:text-slate-100'
                }`}
              >
                {isEditing ? (
                  <form
                    className="flex flex-1 items-center gap-1"
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (editingTitle.trim()) {
                        renameMutation.mutate({ id: conv.id, title: editingTitle.trim() });
                      }
                    }}
                  >
                    <Input
                      value={editingTitle}
                      onChange={(e) => setEditingTitle(e.target.value)}
                      className="h-7 text-xs px-2"
                      autoFocus
                    />
                    <button
                      type="submit"
                      className="p-1 text-emerald-600 hover:text-emerald-700 dark:text-emerald-400 dark:hover:text-emerald-300 cursor-pointer"
                      aria-label="Save title"
                    >
                      <Check className="h-3.5 w-3.5" />
                    </button>
                  </form>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveCitation(null);
                        setManualDocIds(null);
                        setOverrideConv({ baseInitialId: initialConversationId, value: conv.id });
                        setMobileThreadsOpen(false);
                        router.push(`/chat?id=${conv.id}`);
                      }}
                      className="flex-1 min-w-0 text-left cursor-pointer"
                    >
                      <p className="truncate">{conv.title}</p>
                      <p className="font-mono text-[10px] text-slate-400 dark:text-slate-500 mt-0.5 tabular-nums">
                        {formatRelativeTime(conv.lastMessageAt)}
                      </p>
                    </button>
                    <div className="hidden group-hover:flex items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingConvId(conv.id);
                          setEditingTitle(conv.title);
                        }}
                        className="rounded p-1 text-slate-400 hover:bg-white hover:text-slate-800 dark:hover:bg-white/10 dark:hover:text-white cursor-pointer"
                        title="Rename"
                      >
                        <Pencil className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteMutation.mutate(conv.id)}
                        className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/20 dark:hover:text-rose-300 cursor-pointer"
                        title="Delete"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );

  return (
    <div className="flex h-[calc(100vh-7rem)] lg:h-[calc(100vh-3.5rem)] overflow-hidden bg-[#F5F6FB] dark:bg-[#060711]">
      {/* Left Conversations List (Desktop) */}
      <div className="hidden md:flex">{renderThreadsSidebar(false)}</div>

      {/* Mobile Conversations Drawer */}
      {mobileThreadsOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-slate-900/35 dark:bg-[#04050B]/80 backdrop-blur-sm"
            onClick={() => setMobileThreadsOpen(false)}
          />
          <div className="relative z-10 h-full">{renderThreadsSidebar(true)}</div>
        </div>
      )}

      {/* Main Chat Pane */}
      <div className="flex flex-1 min-w-0 flex-col">
        {/* Chat Context Header */}
        <div className="border-b border-slate-200/80 bg-white/85 dark:border-slate-400/12 dark:bg-[#0A0C1B]/75 backdrop-blur-xl px-4 sm:px-5 py-3 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="md:hidden h-8 w-8 shrink-0"
                onClick={() => setMobileThreadsOpen(true)}
                aria-label="Open conversations"
              >
                <PanelLeftOpen className="h-4 w-4" strokeWidth={1.75} />
              </Button>
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-600 dark:bg-cyan-500/12 dark:border-cyan-400/25 dark:text-cyan-300">
                <Sparkles className="h-3.5 w-3.5" strokeWidth={1.75} />
              </div>
              <div className="min-w-0">
                <h1 className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {threadData?.conversation.title || 'New AI Document Chat'}
                </h1>
              </div>
            </div>

            <div className="relative" ref={docPickerRef}>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setShowDocPicker((v) => !v)}
              >
                <Filter className="h-3.5 w-3.5 text-indigo-600 dark:text-cyan-300" strokeWidth={1.75} />
                {selectedDocIds.length === 0 ||
                (completedDocs.length > 0 && selectedDocIds.length === completedDocs.length)
                  ? `All Documents (${completedDocs.length})`
                  : `${selectedDocIds.length} Document${selectedDocIds.length > 1 ? 's' : ''} Selected`}
              </Button>

              {showDocPicker && (
                <div className="absolute right-0 z-30 mt-2 w-80 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-[0_20px_50px_rgba(15,23,42,0.14)] dark:border-slate-400/20 dark:bg-[#0D1022]/95 backdrop-blur-2xl dark:shadow-[0_20px_54px_rgba(0,0,0,0.72)]">
                  <div className="flex items-center justify-between pb-2.5 border-b border-slate-100 dark:border-slate-400/12">
                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                      Filter Query Scope
                    </span>
                    <div className="flex items-center gap-2.5">
                      {selectedDocIds.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setManualDocIds([])}
                          className="text-xs font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 hover:underline cursor-pointer"
                        >
                          Clear
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={completedDocs.length === 0}
                        onClick={() => setManualDocIds(completedDocs.map((d) => d.id))}
                        className="text-xs font-medium text-indigo-600 hover:text-indigo-700 dark:text-cyan-300 dark:hover:text-cyan-200 hover:underline disabled:opacity-40 cursor-pointer"
                      >
                        Use All
                      </button>
                    </div>
                  </div>
                  <div className="mt-2 max-h-60 overflow-y-auto space-y-1">
                    {completedDocs.length === 0 ? (
                      <p className="text-xs text-slate-500 dark:text-slate-400 py-3 text-center">
                        No indexed documents available yet.
                      </p>
                    ) : (
                      completedDocs.map((doc) => {
                        const checked = selectedDocIds.includes(doc.id);
                        return (
                          <label
                            key={doc.id}
                            className={`flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs transition-colors cursor-pointer ${
                              checked
                                ? 'bg-indigo-50 text-indigo-900 dark:bg-cyan-500/12 dark:text-slate-100'
                                : 'text-slate-700 hover:bg-slate-100/80 dark:text-slate-300 dark:hover:bg-white/[0.05]'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleDocSelection(doc.id)}
                              className="rounded border-slate-300 bg-white text-indigo-600 focus:ring-indigo-500 dark:border-slate-500 dark:bg-[#060711] dark:text-cyan-400 dark:focus:ring-cyan-400"
                            />
                            <span className="truncate flex-1">{doc.originalFilename}</span>
                            <span className="font-mono text-[10px] text-slate-400 dark:text-slate-500 tabular-nums">
                              {doc.pageCount}p
                            </span>
                          </label>
                        );
                      })
                    )}
                  </div>
                  <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-400/12 flex justify-end">
                    <Button size="sm" variant="secondary" onClick={() => setShowDocPicker(false)}>
                      Done
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {selectedDocsMeta.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-mono text-[10px] uppercase tracking-wider text-slate-400 dark:text-slate-500 mr-1">
                Scoped to:
              </span>
              {selectedDocsMeta.map((doc) => (
                <span
                  key={doc.id}
                  className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-[11px] font-medium text-indigo-700 dark:border-cyan-400/25 dark:bg-cyan-500/10 dark:text-cyan-200"
                >
                  <FileText className="h-3 w-3 text-indigo-600 dark:text-cyan-300" strokeWidth={1.75} />
                  <span className="max-w-[160px] truncate">{doc.originalFilename}</span>
                  <button
                    type="button"
                    onClick={() => toggleDocSelection(doc.id)}
                    className="rounded-full p-0.5 text-indigo-600 hover:bg-indigo-100 dark:text-cyan-300 dark:hover:bg-cyan-400/20 dark:hover:text-white cursor-pointer"
                    aria-label={`Remove ${doc.originalFilename} from scope`}
                  >
                    <X className="h-2.5 w-2.5" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Messages Area */}
        <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-8 space-y-6">
          {threadLoading ? (
            <div className="mx-auto max-w-3xl space-y-4">
              <Skeleton className="h-12 w-2/3 ml-auto" />
              <Skeleton className="h-28 w-4/5" />
            </div>
          ) : threadError ? (
            <div className="mx-auto max-w-md rounded-2xl border border-rose-200 bg-rose-50 dark:border-rose-500/30 dark:bg-rose-500/10 p-6 text-center">
              <AlertCircle className="mx-auto h-7 w-7 text-rose-500 dark:text-rose-400" strokeWidth={1.75} />
              <p className="mt-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                Could not load this conversation
              </p>
            </div>
          ) : messages.length === 0 && !pendingQuestion ? (
            <div className="mx-auto max-w-2xl py-12 text-center space-y-6">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-indigo-200 bg-indigo-50 text-indigo-600 shadow-xs dark:border-cyan-400/30 dark:bg-transparent dark:bg-gradient-to-br dark:from-indigo-500/20 dark:via-violet-500/15 dark:to-cyan-500/20 dark:text-cyan-300 dark:shadow-[0_0_36px_rgba(56,189,248,0.2)]">
                <Sparkles className="h-6 w-6" strokeWidth={1.75} />
              </div>
              <div>
                <h2 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
                  Ask anything about your documents
                </h2>
                <p className="mt-2 text-sm text-slate-500 dark:text-slate-400 max-w-lg mx-auto leading-relaxed">
                  {completedDocs.length > 0
                    ? `${completedDocs.length} indexed document${completedDocs.length > 1 ? 's' : ''} ready for vector retrieval. Every factual answer cites its exact source document and page.`
                    : 'Upload a PDF, DOCX, or TXT file first to start asking grounded questions.'}
                </p>
              </div>

              {completedDocs.length === 0 ? (
                <Button asChild>
                  <Link href="/documents">Upload Your First Document</Link>
                </Button>
              ) : (
                <div className="grid gap-3 text-left sm:grid-cols-3">
                  {STARTER_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => handleSend(prompt)}
                      className="glass-surface glass-surface-hover rounded-2xl p-4 text-xs leading-relaxed text-slate-700 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white cursor-pointer"
                    >
                      <MessageSquare
                        className="h-3.5 w-3.5 text-indigo-600 dark:text-cyan-300 mb-2"
                        strokeWidth={1.75}
                      />
                      {prompt}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="mx-auto max-w-3xl space-y-6">
              {messages.map((msg) =>
                msg.role === 'user' ? (
                  <div key={msg.id} className="flex justify-end">
                    <div className="max-w-xl rounded-2xl rounded-tr-xs bg-gradient-to-r from-indigo-600 via-violet-600 to-indigo-500 dark:from-indigo-500 dark:via-violet-500 dark:to-cyan-500 px-4 py-3 text-sm text-white shadow-[0_6px_20px_rgba(79,70,229,0.25)] dark:shadow-[0_8px_28px_rgba(99,102,241,0.3)] border border-white/15">
                      {msg.content}
                    </div>
                  </div>
                ) : (
                  <div key={msg.id} className="space-y-3">
                    <div className="glass-surface rounded-2xl p-5 space-y-4">
                      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100 dark:border-slate-400/10">
                        <span className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-indigo-600 dark:text-cyan-300 font-medium">
                          <Sparkles className="h-3.5 w-3.5" strokeWidth={1.75} />
                          ViralLens AI
                        </span>
                        {msg.insufficientEvidence ? (
                          <Badge variant="warning">Insufficient Document Evidence</Badge>
                        ) : (
                          msg.citations.length > 0 && (
                            <Badge variant="success">Grounded · {msg.citations.length} Sources</Badge>
                          )
                        )}
                      </div>

                      <div className="prose-dark">
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>{msg.content}</ReactMarkdown>
                      </div>

                      {msg.citations.length > 0 && (
                        <div className="pt-4 border-t border-slate-100 dark:border-slate-400/12 space-y-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-mono text-[10.5px] uppercase tracking-wider text-slate-400 mr-1">
                              Sources
                            </span>
                            {msg.citations.map((cit) => {
                              const isSelected =
                                activeCitation?.chunkId === cit.chunkId &&
                                activeCitation?.index === cit.index;
                              return (
                                <button
                                  key={`${msg.id}-badge-${cit.index}`}
                                  type="button"
                                  onClick={() => setActiveCitation(cit)}
                                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-mono text-[11px] font-medium transition-all cursor-pointer border ${
                                    isSelected
                                      ? 'bg-gradient-to-r from-indigo-600 to-violet-600 dark:from-indigo-500 dark:to-cyan-500 text-white border-transparent shadow-sm'
                                      : 'bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-100 dark:bg-cyan-500/10 dark:text-cyan-200 dark:border-cyan-400/25 dark:hover:bg-cyan-500/20 dark:hover:border-cyan-400/45'
                                  }`}
                                >
                                  <span>[{cit.index}]</span>
                                  <span className="max-w-[140px] truncate">{cit.documentName}</span>
                                  <span className="opacity-80">p.{cit.pageNumber}</span>
                                </button>
                              );
                            })}
                          </div>

                          <div className="grid gap-2.5 sm:grid-cols-2">
                            {msg.citations.map((cit) => {
                              const isSelected =
                                activeCitation?.chunkId === cit.chunkId &&
                                activeCitation?.index === cit.index;
                              return (
                                <button
                                  key={`${msg.id}-card-${cit.index}`}
                                  type="button"
                                  onClick={() => setActiveCitation(cit)}
                                  className={`rounded-xl border p-3 text-left transition-all cursor-pointer ${
                                    isSelected
                                      ? 'border-amber-300 bg-amber-50/70 dark:border-amber-400/50 dark:bg-amber-500/10 dark:shadow-[0_0_20px_rgba(245,158,11,0.1)]'
                                      : 'border-slate-200/85 bg-slate-50/70 hover:border-indigo-300 hover:bg-indigo-50/40 dark:border-slate-400/14 dark:bg-[#070914]/70 dark:hover:border-cyan-400/40 dark:hover:bg-white/[0.04]'
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-slate-800 dark:text-slate-200">
                                    <span className="flex items-center gap-1.5 truncate">
                                      <FileText
                                        className="h-3.5 w-3.5 text-amber-600 dark:text-amber-300 shrink-0"
                                        strokeWidth={1.75}
                                      />
                                      <span className="truncate">
                                        [{cit.index}] {cit.documentName}
                                      </span>
                                    </span>
                                    <Badge
                                      variant="secondary"
                                      className="font-mono text-[10px] px-1.5 py-0 shrink-0 tabular-nums"
                                    >
                                      p.{cit.pageNumber}
                                      {Number.isFinite(cit.score) && cit.score > 0
                                        ? ` · ${Math.round(cit.score * 100)}%`
                                        : ''}
                                    </Badge>
                                  </div>
                                  <p className="mt-1.5 line-clamp-2 text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                                    {cit.snippet}
                                  </p>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )
              )}

              {pendingQuestion && (
                <>
                  <div className="flex justify-end">
                    <div className="max-w-xl rounded-2xl rounded-tr-xs bg-gradient-to-r from-indigo-600 via-violet-600 to-indigo-500 dark:from-indigo-500 dark:via-violet-500 dark:to-cyan-500 px-4 py-3 text-sm text-white shadow-[0_6px_20px_rgba(79,70,229,0.25)] border border-white/15">
                      {pendingQuestion}
                    </div>
                  </div>
                  <div className="glass-surface rounded-2xl p-5 space-y-3">
                    <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                      <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-300 font-medium">
                        <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={2} /> Analyzing Query
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-indigo-600 dark:text-cyan-300 font-medium">
                        <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={2} /> Searching
                        Vector Index
                      </span>
                      <span className="text-slate-400 dark:text-slate-500">
                        Generating Grounded Answer
                      </span>
                    </div>
                    <Skeleton className="h-4 w-3/4" />
                    <Skeleton className="h-4 w-1/2" />
                  </div>
                </>
              )}

              {lastFailedQuestion && !askMutation.isPending && (
                <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200 px-4 py-3 text-xs">
                  <span className="truncate">
                    Failed to answer: &ldquo;{lastFailedQuestion}&rdquo;
                  </span>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleSend(lastFailedQuestion)}
                  >
                    <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.75} />
                    Retry
                  </Button>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>
          )}
        </div>

        {/* Bottom Composer */}
        <div className="border-t border-slate-200/80 bg-white/85 dark:border-slate-400/12 dark:bg-[#090B18]/85 backdrop-blur-2xl p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="mx-auto max-w-3xl space-y-2"
          >
            <div className="flex items-end gap-2.5 rounded-2xl border border-slate-200 bg-white p-2 shadow-xs focus-within:border-indigo-400 focus-within:ring-2 focus-within:ring-indigo-500/15 dark:border-slate-400/20 dark:bg-[#060711]/90 dark:shadow-[0_8px_30px_rgba(0,0,0,0.4),inset_0_1px_0_rgba(255,255,255,0.04)] dark:focus-within:border-cyan-400/50 dark:focus-within:ring-cyan-400/15 transition-all">
              <textarea
                rows={1}
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSend();
                  }
                }}
                placeholder="Ask a question about your uploaded documents..."
                className="flex-1 resize-none bg-transparent px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 dark:text-slate-100 dark:placeholder:text-slate-500 focus:outline-none"
              />
              <Button
                type="submit"
                disabled={!question.trim() || askMutation.isPending}
                className="h-9 px-4 rounded-xl shrink-0"
              >
                {askMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" strokeWidth={1.75} />
                )}
                <span className="sr-only sm:not-sr-only">Send</span>
              </Button>
            </div>
            <p className="font-mono text-[10px] text-slate-400 dark:text-slate-500 flex items-center justify-between px-1 tabular-nums">
              <span>
                {selectedDocIds.length === 0
                  ? `Searching across all ${completedDocs.length} indexed document${completedDocs.length === 1 ? '' : 's'}`
                  : `Scoped to ${selectedDocIds.length} selected document${selectedDocIds.length === 1 ? '' : 's'}`}
              </span>
              <span className="hidden sm:inline">Enter to send · Shift+Enter for newline</span>
            </p>
          </form>
        </div>
      </div>

      {/* Right Citation Viewer Split Panel */}
      {activeCitation && (
        <DocumentViewerPanel
          key={`${activeCitation.documentId}-${activeCitation.pageNumber}-${activeCitation.chunkId}`}
          citation={activeCitation}
          onClose={() => setActiveCitation(null)}
        />
      )}
    </div>
  );
}
