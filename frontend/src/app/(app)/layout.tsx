'use client';

import React, { Suspense, useState } from 'react';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import {
  CheckCircle2,
  ChevronDown,
  Loader2,
  LogOut,
  Search,
  Settings,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { AppSidebar } from '@/components/layout/AppSidebar';
import { CommandPalette } from '@/components/layout/CommandPalette';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { DocumentDropzone } from '@/features/documents/DocumentDropzone';
import { useAuth } from '@/hooks/useAuth';

function ProtectedShell({ children }: { children: React.ReactNode }) {
  const { user, isLoading, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [commandOpen, setCommandOpen] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);

  React.useEffect(() => {
    if (!isLoading && !user) {
      const search = typeof window !== 'undefined' ? window.location.search : '';
      const target = `${pathname || '/dashboard'}${search}`;
      router.replace(`/login?next=${encodeURIComponent(target)}`);
    }
  }, [isLoading, user, router, pathname]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#F5F6FB] dark:bg-[#060711] text-slate-500 dark:text-slate-400 gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-indigo-200 bg-white shadow-sm dark:border-cyan-400/25 dark:bg-[#0C0E1D] dark:shadow-[0_0_28px_rgba(56,189,248,0.18)]">
          <Loader2 className="h-5 w-5 animate-spin text-indigo-600 dark:text-cyan-400" strokeWidth={2} />
        </div>
        <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
          Loading your workspace...
        </p>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  const initials = (user.name || 'U')
    .split(' ')
    .map((part) => part[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  return (
    <div className="relative min-h-screen flex flex-col lg:flex-row bg-[#F5F6FB] text-slate-900 dark:bg-[#060711] dark:text-slate-50">
      {/* Subtle Ambient Backdrops */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden z-0">
        <div className="absolute -top-48 left-1/4 h-[520px] w-[520px] rounded-full bg-indigo-400/[0.07] dark:bg-indigo-600/[0.08] blur-[140px]" />
        <div className="absolute top-1/4 right-1/6 h-[400px] w-[400px] rounded-full bg-sky-400/[0.05] dark:bg-cyan-500/[0.055] blur-[130px]" />
        <div className="absolute -bottom-32 left-1/2 h-[440px] w-[440px] rounded-full bg-violet-400/[0.06] dark:bg-violet-600/[0.06] blur-[140px]" />
      </div>

      <AppSidebar />

      <div className="relative z-10 flex flex-1 min-w-0 flex-col">
        {/* Unified Top Action Bar */}
        <header className="sticky top-14 lg:top-0 z-20 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-slate-200/80 bg-white/85 dark:border-slate-400/12 dark:bg-[#060711]/80 backdrop-blur-2xl px-4 sm:px-6">
          <button
            type="button"
            onClick={() => setCommandOpen(true)}
            className="group flex items-center justify-between gap-2.5 w-full max-w-[200px] sm:max-w-xs md:max-w-sm rounded-xl border border-slate-200/90 bg-slate-50/75 px-3 py-1.5 text-xs text-slate-500 hover:border-indigo-300 hover:bg-white hover:text-slate-800 dark:border-slate-400/15 dark:bg-[#0C0E1D]/85 dark:text-slate-400 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] dark:hover:border-cyan-400/35 dark:hover:text-slate-200 transition-all cursor-pointer"
          >
            <span className="flex items-center gap-2 truncate">
              <Search
                className="h-3.5 w-3.5 text-indigo-500 dark:text-cyan-400/80 group-hover:text-indigo-600 dark:group-hover:text-cyan-300 shrink-0 transition-colors"
                strokeWidth={1.75}
              />
              <span className="truncate">Search documents &amp; chats...</span>
            </span>
            <kbd className="hidden sm:inline-flex items-center gap-0.5 rounded-md border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] text-slate-500 dark:border-slate-400/20 dark:bg-[#060711] dark:text-slate-400">
              ⌘K
            </kbd>
          </button>

          <div className="flex items-center gap-2.5 shrink-0">
            <ThemeToggle />

            {/* User Profile Dropdown at Top-Right */}
            <DropdownMenu.Root modal={false}>
              <DropdownMenu.Trigger asChild>
                <button
                  type="button"
                  className="flex items-center gap-2.5 rounded-xl border border-slate-200/90 bg-white px-2.5 py-1.5 text-left shadow-2xs hover:border-indigo-300 hover:bg-slate-50/70 dark:border-slate-400/18 dark:bg-[#0C0E1D]/90 dark:shadow-[0_4px_16px_rgba(0,0,0,0.3),inset_0_1px_0_rgba(255,255,255,0.05)] dark:hover:border-cyan-400/35 dark:hover:bg-white/[0.06] transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40 dark:focus-visible:ring-cyan-400/50 cursor-pointer"
                >
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-600 via-violet-600 to-indigo-500 dark:from-indigo-500 dark:via-violet-500 dark:to-cyan-400 text-[11px] font-semibold text-white ring-1 ring-white/20 shadow-[0_2px_10px_rgba(79,70,229,0.28)] dark:shadow-[0_0_14px_rgba(56,189,248,0.28)]">
                    {initials}
                  </div>
                  <div className="hidden sm:flex items-center gap-1.5 min-w-0 max-w-[160px]">
                    <span className="truncate text-xs font-medium text-slate-800 dark:text-slate-100">
                      {user.name}
                    </span>
                    {user.isEmailVerified && (
                      <CheckCircle2
                        className="h-3 w-3 shrink-0 text-emerald-500 dark:text-emerald-400"
                        strokeWidth={2}
                      />
                    )}
                  </div>
                  <ChevronDown
                    className="h-3.5 w-3.5 text-slate-400"
                    strokeWidth={1.75}
                  />
                </button>
              </DropdownMenu.Trigger>

              <DropdownMenu.Portal>
                <DropdownMenu.Content
                  align="end"
                  sideOffset={8}
                  className="z-50 w-64 rounded-2xl border border-slate-200 bg-white/98 p-2 text-slate-900 shadow-[0_20px_50px_rgba(15,23,42,0.12)] dark:border-slate-400/20 dark:bg-[#0D1022]/95 backdrop-blur-2xl dark:text-slate-100 dark:shadow-[0_20px_54px_rgba(0,0,0,0.72),0_0_32px_rgba(56,189,248,0.08)]"
                >
                  <div className="px-2.5 py-2 border-b border-slate-100 dark:border-slate-400/12 mb-1">
                    <div className="flex items-center gap-1.5">
                      <p className="truncate text-xs font-semibold text-slate-900 dark:text-slate-50">
                        {user.name}
                      </p>
                      {user.isEmailVerified && (
                        <CheckCircle2
                          className="h-3 w-3 shrink-0 text-emerald-500 dark:text-emerald-400"
                          strokeWidth={2}
                        />
                      )}
                    </div>
                    <p className="truncate font-mono text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {user.email}
                    </p>
                  </div>

                  <DropdownMenu.Item asChild>
                    <Link
                      href="/settings"
                      className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-slate-700 outline-none hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-white/[0.07] dark:hover:text-white transition-colors cursor-pointer"
                    >
                      <Settings className="h-3.5 w-3.5 text-indigo-600 dark:text-cyan-400" strokeWidth={1.75} />
                      <span>Account Settings</span>
                    </Link>
                  </DropdownMenu.Item>

                  <DropdownMenu.Separator className="my-1 h-px bg-slate-100 dark:bg-slate-400/12" />

                  <DropdownMenu.Item
                    onSelect={() => void logout()}
                    className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-rose-600 outline-none hover:bg-rose-50 hover:text-rose-700 dark:text-rose-300 dark:hover:bg-rose-500/15 dark:hover:text-rose-200 transition-colors cursor-pointer"
                  >
                    <LogOut className="h-3.5 w-3.5" strokeWidth={1.75} />
                    <span>Log out</span>
                  </DropdownMenu.Item>
                </DropdownMenu.Content>
              </DropdownMenu.Portal>
            </DropdownMenu.Root>
          </div>
        </header>

        <main className="flex-1 min-w-0">{children}</main>
      </div>

      {/* Global Command Search */}
      <CommandPalette
        open={commandOpen}
        onOpenChange={setCommandOpen}
        onOpenUpload={() => setUploadOpen(true)}
      />

      {/* Global Upload Document Modal */}
      <Dialog open={uploadOpen} onOpenChange={setUploadOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Upload Document</DialogTitle>
            <DialogDescription>
              Upload a PDF, DOCX, or TXT file. Pages and tables are extracted, chunked, and
              indexed for grounded AI answers with citations.
            </DialogDescription>
          </DialogHeader>
          <div className="mt-4">
            <DocumentDropzone compact onSuccess={() => setUploadOpen(false)} />
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function ProtectedAppLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex flex-col items-center justify-center bg-[#F5F6FB] dark:bg-[#060711] text-slate-500 dark:text-slate-400 gap-3">
          <Loader2 className="h-6 w-6 animate-spin text-indigo-600 dark:text-cyan-400" />
          <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
            Loading your workspace...
          </p>
        </div>
      }
    >
      <ProtectedShell>{children}</ProtectedShell>
    </Suspense>
  );
}
