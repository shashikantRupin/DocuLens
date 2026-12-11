'use client';

import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowRight,
  FileText,
  Loader2,
  MessageSquare,
  MessageSquarePlus,
  Pencil,
  Search,
  Trash2,
} from 'lucide-react';
import Link from 'next/link';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { apiFetch } from '@/lib/api';
import { formatRelativeTime } from '@/lib/utils';
import { ConversationDto } from '@/types/api';

type TimeBucket = 'Today' | 'Yesterday' | 'Last 7 Days' | 'Older';

function getTimeBucket(dateInput: string): TimeBucket {
  const date = new Date(dateInput);
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfYesterday = startOfToday - 86400000;
  const startOfWeek = startOfToday - 6 * 86400000;
  const ts = date.getTime();

  if (ts >= startOfToday) return 'Today';
  if (ts >= startOfYesterday) return 'Yesterday';
  if (ts >= startOfWeek) return 'Last 7 Days';
  return 'Older';
}

export default function ChatHistoryPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [renameTarget, setRenameTarget] = useState<ConversationDto | null>(null);
  const [newTitle, setNewTitle] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<ConversationDto | null>(null);

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['conversations', search],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      params.set('limit', '50');
      const res = await apiFetch<{ conversations: ConversationDto[] }>(
        `/conversations?${params.toString()}`
      );
      return res.data.conversations;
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
      toast.success('Conversation renamed');
      setRenameTarget(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['conversations'] }),
        queryClient.invalidateQueries({ queryKey: ['command-conversations'] }),
      ]);
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Rename failed');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiFetch(`/conversations/${id}`, { method: 'DELETE' });
    },
    onSuccess: async () => {
      toast.success('Conversation deleted');
      setDeleteTarget(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['conversations'] }),
        queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] }),
        queryClient.invalidateQueries({ queryKey: ['command-conversations'] }),
      ]);
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Delete failed');
    },
  });

  const grouped = useMemo(() => {
    const conversations = data || [];
    const buckets: Record<TimeBucket, ConversationDto[]> = {
      Today: [],
      Yesterday: [],
      'Last 7 Days': [],
      Older: [],
    };
    for (const conv of conversations) {
      buckets[getTimeBucket(conv.lastMessageAt)].push(conv);
    }
    return (['Today', 'Yesterday', 'Last 7 Days', 'Older'] as TimeBucket[])
      .map((label) => ({ label, items: buckets[label] }))
      .filter((group) => group.items.length > 0);
  }, [data]);

  const conversations = data || [];

  return (
    <div className="mx-auto max-w-5xl p-6 lg:p-8 space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-indigo-600 dark:text-cyan-400">
            Session Archive
          </p>
          <h1 className="mt-1.5 text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            Chat History
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Search, rename, resume, or delete your private AI conversations.
          </p>
        </div>

        <Button asChild>
          <Link href="/chat">
            <MessageSquarePlus className="h-4 w-4" strokeWidth={1.75} />
            Start New Chat
          </Link>
        </Button>
      </div>

      <div className="relative max-w-sm">
        <Search
          className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-slate-500"
          strokeWidth={1.75}
        />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search conversations..."
          className="pl-9"
        />
      </div>

      {isError ? (
        <Card className="border-rose-200 bg-rose-50 dark:border-rose-500/30 dark:bg-rose-500/10">
          <CardContent className="p-6 flex items-center gap-3 text-rose-800 dark:text-rose-200 text-sm">
            <AlertCircle className="h-5 w-5 text-rose-600 dark:text-rose-400 shrink-0" strokeWidth={1.75} />
            <span>{error instanceof Error ? error.message : 'Failed to load chat history'}</span>
          </CardContent>
        </Card>
      ) : isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-20 w-full" />
          ))}
        </div>
      ) : conversations.length === 0 ? (
        <Card>
          <CardContent className="p-12 text-center">
            <MessageSquare className="mx-auto h-10 w-10 text-slate-300 dark:text-slate-600" strokeWidth={1.5} />
            <p className="mt-3 text-sm font-semibold text-slate-800 dark:text-slate-200">
              No conversations found
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {search.trim()
                ? 'Try adjusting your search query.'
                : 'Start an AI Chat session to explore your uploaded documents.'}
            </p>
            {!search.trim() && (
              <Button size="sm" className="mt-4" asChild>
                <Link href="/chat">Open AI Chat</Link>
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {grouped.map((group) => (
            <div key={group.label} className="space-y-3">
              <div className="flex items-center gap-3">
                <h2 className="font-mono text-[11px] uppercase tracking-[0.16em] text-slate-500 dark:text-slate-400">
                  {group.label}
                </h2>
                <span className="h-px flex-1 bg-slate-200 dark:bg-slate-400/12" />
              </div>

              <div className="space-y-2.5">
                {group.items.map((conv) => (
                  <Card key={conv.id} className="glass-surface-hover">
                    <CardContent className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4">
                      <Link
                        href={`/chat?id=${conv.id}`}
                        className="flex items-start gap-3.5 min-w-0 flex-1 group"
                      >
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-violet-100 bg-violet-50 text-violet-600 dark:border-violet-400/25 dark:bg-violet-500/12 dark:text-violet-300 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
                          <MessageSquare className="h-4 w-4" strokeWidth={1.75} />
                        </div>
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-slate-900 group-hover:text-indigo-600 dark:text-slate-100 dark:group-hover:text-cyan-300 transition-colors">
                            {conv.title}
                          </p>
                          {conv.lastMessagePreview && (
                            <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400 max-w-xl">
                              {conv.lastMessagePreview}
                            </p>
                          )}
                          <div className="mt-1.5 flex flex-wrap items-center gap-2 font-mono text-[11px] text-slate-400 dark:text-slate-500 tabular-nums">
                            <span>{conv.messageCount ?? 0} messages</span>
                            <span>·</span>
                            <span>Updated {formatRelativeTime(conv.lastMessageAt)}</span>
                            {conv.documentIds.length > 0 && (
                              <>
                                <span>·</span>
                                <span className="inline-flex items-center gap-1 text-indigo-600 dark:text-cyan-300">
                                  <FileText className="h-3 w-3" strokeWidth={1.75} />
                                  {conv.documentIds.length} scoped
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      </Link>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <Button size="sm" variant="outline" asChild>
                          <Link href={`/chat?id=${conv.id}`}>
                            Open <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
                          </Link>
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            setRenameTarget(conv);
                            setNewTitle(conv.title);
                          }}
                          title="Rename conversation"
                        >
                          <Pencil className="h-4 w-4" strokeWidth={1.75} />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:text-rose-400 dark:hover:bg-rose-500/10 dark:hover:text-rose-300"
                          onClick={() => setDeleteTarget(conv)}
                          title="Delete conversation"
                        >
                          <Trash2 className="h-4 w-4" strokeWidth={1.75} />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Rename Dialog */}
      <Dialog
        open={Boolean(renameTarget)}
        onOpenChange={(open) => {
          if (!open) setRenameTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rename Conversation</DialogTitle>
            <DialogDescription>Give this conversation a clearer title.</DialogDescription>
          </DialogHeader>
          <form
            className="mt-4 space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (renameTarget && newTitle.trim()) {
                renameMutation.mutate({ id: renameTarget.id, title: newTitle.trim() });
              }
            }}
          >
            <Input
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Conversation title"
              autoFocus
            />
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setRenameTarget(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={!newTitle.trim() || renameMutation.isPending}>
                {renameMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  'Save Title'
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <Dialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Conversation</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete{' '}
              <strong className="text-slate-900 dark:text-slate-100">
                {deleteTarget?.title}
              </strong>{' '}
              and all its messages?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={deleteMutation.isPending}
              onClick={() => {
                if (deleteTarget) deleteMutation.mutate(deleteTarget.id);
              }}
            >
              {deleteMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                'Delete'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
