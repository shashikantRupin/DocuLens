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
  MessageSquarePlus,
  Pencil,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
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
}

const STARTER_PROMPTS = [
  'Summarize the key policies and obligations in my uploaded documents.',
  'List all important dates, deadlines, or numeric thresholds mentioned.',
  'What tables or fee schedules appear in these documents?',
];

export function ChatWorkspace({
  initialConversationId,
  initialDocId,
}: ChatWorkspaceProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const [overrideConvId, setOverrideConvId] = useState<string | null | undefined>(undefined);
  const activeConversationId =
    overrideConvId === undefined ? initialConversationId : overrideConvId ?? undefined;
  const [manualDocIds, setManualDocIds] = useState<string[] | null>(null);
  const [showDocPicker, setShowDocPicker] = useState(false);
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

  const selectedDocIds =
    manualDocIds ??
    (initialDocId ? [initialDocId] : threadData?.conversation.documentIds ?? []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [threadData?.messages.length, pendingQuestion]);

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
      setOverrideConvId(result.conversation.id);

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['conversations'] }),
        queryClient.invalidateQueries({ queryKey: ['conversation', result.conversation.id] }),
        queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] }),
      ]);

      if (isNew) {
        router.replace(`/chat/${result.conversation.id}`);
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
      ]);
      if (activeConversationId === deletedId) {
        setOverrideConvId(null);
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

  return (
    <div className="flex h-[calc(100vh-3.5rem)] lg:h-screen overflow-hidden bg-white">
      {/* Left Conversations List */}
      <div className="hidden md:flex w-64 shrink-0 flex-col border-r border-slate-200 bg-slate-50/60">
        <div className="p-3 border-b border-slate-200">
          <Button
            className="w-full justify-start"
            size="sm"
            onClick={() => {
              setOverrideConvId(null);
              setManualDocIds(null);
              setActiveCitation(null);
              setLastFailedQuestion(null);
              router.push('/chat');
            }}
          >
            <MessageSquarePlus className="h-4 w-4" />
            New Chat
          </Button>
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {convsLoading ? (
            <div className="space-y-2 p-2">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-11 w-full" />
              ))}
            </div>
          ) : conversations.length === 0 ? (
            <p className="px-3 py-6 text-center text-xs text-slate-400">
              No saved conversations yet.
            </p>
          ) : (
            conversations.map((conv) => {
              const isActive = conv.id === activeConversationId;
              const isEditing = editingConvId === conv.id;
              return (
                <div
                  key={conv.id}
                  className={`group flex items-center justify-between gap-1 rounded-lg px-2.5 py-2 text-xs transition-colors ${
                    isActive
                      ? 'bg-blue-50 text-blue-800 font-medium'
                      : 'text-slate-700 hover:bg-slate-100'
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
                        className="p-1 text-emerald-600 hover:text-emerald-700"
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
                          setOverrideConvId(conv.id);
                          router.push(`/chat/${conv.id}`);
                        }}
                        className="flex-1 min-w-0 text-left cursor-pointer"
                      >
                        <p className="truncate">{conv.title}</p>
                        <p className="text-[10px] text-slate-400 mt-0.5">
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
                          className="rounded p-1 text-slate-400 hover:bg-white hover:text-slate-700"
                          title="Rename"
                        >
                          <Pencil className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteMutation.mutate(conv.id)}
                          className="rounded p-1 text-slate-400 hover:bg-white hover:text-red-600"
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

      {/* Main Chat Pane */}
      <div className="flex flex-1 min-w-0 flex-col">
        {/* Top Bar with Document Scope */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3 bg-white">
          <div className="flex items-center gap-2 min-w-0">
            <Sparkles className="h-4 w-4 text-blue-600 shrink-0" />
            <h1 className="truncate text-sm font-semibold text-slate-900">
              {threadData?.conversation.title || 'New AI Document Chat'}
            </h1>
          </div>

          <div className="relative">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setShowDocPicker((v) => !v)}
            >
              <Filter className="h-3.5 w-3.5" />
              {selectedDocIds.length === 0
                ? `All Documents (${completedDocs.length})`
                : `${selectedDocIds.length} Document${selectedDocIds.length > 1 ? 's' : ''} Selected`}
            </Button>

            {showDocPicker && (
              <div className="absolute right-0 z-30 mt-2 w-72 rounded-xl border border-slate-200 bg-white p-3 shadow-lg">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <span className="text-xs font-semibold text-slate-700">Filter Query Scope</span>
                  <button
                    type="button"
                    onClick={() => setManualDocIds([])}
                    className="text-xs text-blue-600 hover:underline cursor-pointer"
                  >
                    Use All
                  </button>
                </div>
                <div className="mt-2 max-h-56 overflow-y-auto space-y-1">
                  {completedDocs.length === 0 ? (
                    <p className="text-xs text-slate-500 py-2">
                      No completed documents available yet.
                    </p>
                  ) : (
                    completedDocs.map((doc) => {
                      const checked = selectedDocIds.includes(doc.id);
                      return (
                        <label
                          key={doc.id}
                          className="flex items-center gap-2 rounded-md px-2 py-1.5 text-xs hover:bg-slate-50 cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleDocSelection(doc.id)}
                            className="rounded border-slate-300 text-blue-600"
                          />
                          <span className="truncate text-slate-700">{doc.originalFilename}</span>
                        </label>
                      );
                    })
                  )}
                </div>
                <div className="mt-2 pt-2 border-t border-slate-100 flex justify-end">
                  <Button size="sm" variant="secondary" onClick={() => setShowDocPicker(false)}>
                    Done
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Messages Area */}
        <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-8 space-y-6 bg-slate-50/40">
          {threadLoading ? (
            <div className="mx-auto max-w-3xl space-y-4">
              <Skeleton className="h-12 w-2/3 ml-auto" />
              <Skeleton className="h-28 w-4/5" />
            </div>
          ) : threadError ? (
            <div className="mx-auto max-w-md rounded-xl border border-red-200 bg-red-50 p-6 text-center">
              <AlertCircle className="mx-auto h-7 w-7 text-red-500" />
              <p className="mt-2 text-sm font-semibold text-red-900">
                Could not load this conversation
              </p>
            </div>
          ) : messages.length === 0 && !pendingQuestion ? (
            <div className="mx-auto max-w-2xl py-12 text-center space-y-6">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
                <Sparkles className="h-6 w-6" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-slate-900">
                  Ask anything about your documents
                </h2>
                <p className="mt-2 text-sm text-slate-500">
                  {completedDocs.length > 0
                    ? `${completedDocs.length} indexed document${completedDocs.length > 1 ? 's' : ''} ready for retrieval. Answers always cite their exact source and page.`
                    : 'Upload a PDF, DOCX, or TXT file first to start asking grounded questions.'}
                </p>
              </div>

              {completedDocs.length === 0 ? (
                <Button asChild>
                  <Link href="/documents">Upload Your First Document</Link>
                </Button>
              ) : (
                <div className="grid gap-2.5 text-left sm:grid-cols-3">
                  {STARTER_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => handleSend(prompt)}
                      className="rounded-xl border border-slate-200 bg-white p-3.5 text-xs text-slate-700 hover:border-blue-300 hover:bg-blue-50/40 transition-colors cursor-pointer"
                    >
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
                    <div className="max-w-xl rounded-2xl rounded-tr-xs bg-blue-600 px-4 py-3 text-sm text-white shadow-xs">
                      {msg.content}
                    </div>
                  </div>
                ) : (
                  <div key={msg.id} className="space-y-3">
                    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs space-y-3">
                      <div className="prose prose-sm max-w-none prose-slate">
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>{msg.content}</ReactMarkdown>
                      </div>

                      {msg.citations.length > 0 && (
                        <div className="pt-3 border-t border-slate-100 space-y-2.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-xs font-medium text-slate-500 mr-1">
                              Sources:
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
                                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold transition-colors cursor-pointer ${
                                    isSelected
                                      ? 'bg-blue-600 text-white'
                                      : 'bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200'
                                  }`}
                                >
                                  <span>[{cit.index}]</span>
                                  <span className="max-w-[140px] truncate">{cit.documentName}</span>
                                  <span>p.{cit.pageNumber}</span>
                                </button>
                              );
                            })}
                          </div>

                          <div className="grid gap-2 sm:grid-cols-2">
                            {msg.citations.map((cit) => (
                              <button
                                key={`${msg.id}-card-${cit.index}`}
                                type="button"
                                onClick={() => setActiveCitation(cit)}
                                className="rounded-lg border border-slate-200 bg-slate-50/70 p-2.5 text-left hover:border-blue-300 hover:bg-blue-50/40 transition-colors cursor-pointer"
                              >
                                <div className="flex items-center justify-between text-[11px] font-semibold text-slate-800">
                                  <span className="flex items-center gap-1 truncate">
                                    <FileText className="h-3 w-3 text-blue-600 shrink-0" />
                                    [{cit.index}] {cit.documentName}
                                  </span>
                                  <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                                    Page {cit.pageNumber}
                                  </Badge>
                                </div>
                                <p className="mt-1 line-clamp-2 text-[11px] text-slate-500 leading-relaxed">
                                  {cit.snippet}
                                </p>
                              </button>
                            ))}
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
                    <div className="max-w-xl rounded-2xl rounded-tr-xs bg-blue-600 px-4 py-3 text-sm text-white shadow-xs">
                      {pendingQuestion}
                    </div>
                  </div>
                  <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs space-y-2.5">
                    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1.5 text-emerald-600 font-medium">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Analyzing Query
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-blue-600 font-medium">
                        <Loader2 className="h-3.5 w-3.5 animate-spin" /> Searching Vector Index
                      </span>
                      <span className="text-slate-400">Generating Grounded Answer</span>
                    </div>
                    <Skeleton className="h-4 w-3/4" />
                    <Skeleton className="h-4 w-1/2" />
                  </div>
                </>
              )}

              {lastFailedQuestion && !askMutation.isPending && (
                <div className="flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">
                  <span>Failed to answer: &ldquo;{lastFailedQuestion}&rdquo;</span>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleSend(lastFailedQuestion)}
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Retry
                  </Button>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>
          )}
        </div>

        {/* Bottom Composer */}
        <div className="border-t border-slate-200 bg-white p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="mx-auto flex max-w-3xl items-end gap-2.5"
          >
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
              className="flex-1 resize-none rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
            <Button
              type="submit"
              disabled={!question.trim() || askMutation.isPending}
              className="h-10 px-4"
            >
              {askMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              <span className="sr-only sm:not-sr-only">Send</span>
            </Button>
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
