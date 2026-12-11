'use client';

import React, { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  FileText,
  History,
  LayoutDashboard,
  Loader2,
  MessageSquare,
  Search,
  Settings,
  Upload,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { apiFetch } from '@/lib/api';
import { formatRelativeTime } from '@/lib/utils';
import { ConversationDto, DocumentDto } from '@/types/api';

interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onOpenUpload: () => void;
}

const QUICK_ROUTES = [
  { label: 'Dashboard Overview', href: '/dashboard', icon: LayoutDashboard },
  { label: 'My Documents', href: '/documents', icon: FileText },
  { label: 'AI Chat Workspace', href: '/chat', icon: MessageSquare },
  { label: 'Chat History', href: '/history', icon: History },
  { label: 'Account Settings', href: '/settings', icon: Settings },
];

export function CommandPalette({ open, onOpenChange, onOpenUpload }: CommandPaletteProps) {
  const router = useRouter();
  const [query, setQuery] = useState('');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        onOpenChange(!open);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onOpenChange]);

  const { data: docsData, isFetching: docsLoading } = useQuery({
    queryKey: ['command-documents', query],
    enabled: open,
    queryFn: async () => {
      const params = new URLSearchParams({ limit: '6' });
      if (query.trim()) params.set('search', query.trim());
      const res = await apiFetch<{ documents: DocumentDto[] }>(`/documents?${params.toString()}`);
      return res.data.documents;
    },
  });

  const { data: convsData, isFetching: convsLoading } = useQuery({
    queryKey: ['command-conversations', query],
    enabled: open,
    queryFn: async () => {
      const params = new URLSearchParams({ limit: '6' });
      if (query.trim()) params.set('search', query.trim());
      const res = await apiFetch<{ conversations: ConversationDto[] }>(
        `/conversations?${params.toString()}`
      );
      return res.data.conversations;
    },
  });

  const documents = docsData || [];
  const conversations = convsData || [];
  const isSearching = docsLoading || convsLoading;

  const navigate = (href: string) => {
    onOpenChange(false);
    setQuery('');
    router.push(href);
  };

  const filteredRoutes = QUICK_ROUTES.filter((r) =>
    r.label.toLowerCase().includes(query.trim().toLowerCase())
  );

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        if (!next) setQuery('');
      }}
    >
      <DialogContent className="max-w-xl p-0 overflow-hidden gap-0">
        <DialogHeader className="sr-only">
          <DialogTitle>Search Documents and Conversations</DialogTitle>
          <DialogDescription>Jump to documents, conversations, or workspace pages.</DialogDescription>
        </DialogHeader>

        <div className="flex items-center gap-3 border-b border-slate-200 dark:border-slate-400/15 px-4 py-3.5 bg-slate-50/70 dark:bg-[#070914]/70">
          <Search className="h-4 w-4 shrink-0 text-indigo-600 dark:text-cyan-400" strokeWidth={1.75} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search your documents, chat threads, or pages..."
            className="flex-1 bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
            autoFocus
          />
          {isSearching && (
            <Loader2 className="h-4 w-4 animate-spin text-indigo-600 dark:text-cyan-400 shrink-0" />
          )}
          <kbd className="hidden sm:inline-flex items-center rounded border border-slate-200 bg-white dark:border-slate-400/20 dark:bg-[#0C0E1D] px-1.5 py-0.5 font-mono text-[10px] text-slate-500 dark:text-slate-400">
            ESC
          </kbd>
        </div>

        <div className="max-h-[400px] overflow-y-auto p-2.5 space-y-4">
          {/* Quick Actions */}
          <div>
            <p className="px-2.5 pb-1.5 font-mono text-[10px] uppercase tracking-wider text-slate-400 dark:text-slate-500">
              Actions &amp; Navigation
            </p>
            <div className="space-y-0.5">
              <button
                type="button"
                onClick={() => {
                  onOpenChange(false);
                  setQuery('');
                  onOpenUpload();
                }}
                className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-sm text-slate-800 hover:bg-indigo-50 dark:text-slate-200 dark:hover:bg-cyan-500/12 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2.5">
                  <Upload className="h-4 w-4 text-indigo-600 dark:text-cyan-400" strokeWidth={1.75} />
                  <span>Upload New Document</span>
                </span>
                <span className="font-mono text-[10px] text-indigo-600 dark:text-cyan-300">
                  PDF · DOCX · TXT
                </span>
              </button>
              {filteredRoutes.map((route) => {
                const Icon = route.icon;
                return (
                  <button
                    key={route.href}
                    type="button"
                    onClick={() => navigate(route.href)}
                    className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-sm text-slate-700 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-white/[0.06] dark:hover:text-white transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="h-4 w-4 text-slate-400" strokeWidth={1.75} />
                      <span>{route.label}</span>
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 text-slate-400 dark:text-slate-500" strokeWidth={1.75} />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Documents */}
          <div>
            <p className="px-2.5 pb-1.5 font-mono text-[10px] uppercase tracking-wider text-slate-400 dark:text-slate-500">
              Your Documents
            </p>
            {documents.length === 0 ? (
              <p className="px-2.5 py-2 text-xs text-slate-500">
                {query.trim() ? 'No matching documents found.' : 'No documents uploaded yet.'}
              </p>
            ) : (
              <div className="space-y-0.5">
                {documents.map((doc) => (
                  <button
                    key={doc.id}
                    type="button"
                    onClick={() => navigate(`/documents/view?id=${doc.id}`)}
                    className="flex w-full items-center justify-between gap-3 rounded-xl px-2.5 py-2 text-left hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <FileText className="h-4 w-4 shrink-0 text-indigo-600 dark:text-cyan-400" strokeWidth={1.75} />
                      <span className="truncate text-sm text-slate-800 dark:text-slate-200">
                        {doc.originalFilename}
                      </span>
                    </span>
                    <span className="shrink-0 font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                      v{doc.activeVersionNumber || 1} · {doc.pageCount}p
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Conversations */}
          <div>
            <p className="px-2.5 pb-1.5 font-mono text-[10px] uppercase tracking-wider text-slate-400 dark:text-slate-500">
              Recent Conversations
            </p>
            {conversations.length === 0 ? (
              <p className="px-2.5 py-2 text-xs text-slate-500">
                {query.trim() ? 'No matching conversations found.' : 'No conversations yet.'}
              </p>
            ) : (
              <div className="space-y-0.5">
                {conversations.map((conv) => (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => navigate(`/chat?id=${conv.id}`)}
                    className="flex w-full items-center justify-between gap-3 rounded-xl px-2.5 py-2 text-left hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <MessageSquare className="h-4 w-4 shrink-0 text-violet-600 dark:text-violet-400" strokeWidth={1.75} />
                      <span className="truncate text-sm text-slate-800 dark:text-slate-200">
                        {conv.title}
                      </span>
                    </span>
                    <span className="shrink-0 font-mono text-[11px] text-slate-500">
                      {formatRelativeTime(conv.lastMessageAt)}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
