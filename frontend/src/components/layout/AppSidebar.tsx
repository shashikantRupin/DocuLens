'use client';

import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ChevronsLeft,
  ChevronsRight,
  FileText,
  History,
  LayoutDashboard,
  Menu,
  MessageSquare,
  Settings,
  ShieldCheck,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BrandLogo } from '@/components/layout/BrandLogo';
import { apiFetch } from '@/lib/api';
import { cn } from '@/lib/utils';

const NAV_ITEMS = [
  { label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  { label: 'My Documents', href: '/documents', icon: FileText },
  { label: 'AI Chat', href: '/chat', icon: MessageSquare },
  { label: 'Chat History', href: '/history', icon: History },
  { label: 'Settings', href: '/settings', icon: Settings },
];

export function AppSidebar() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  const { data: healthOk } = useQuery({
    queryKey: ['api-health'],
    queryFn: async () => {
      try {
        const res = await apiFetch<{ status: string }>('/health');
        return res.data.status === 'ok';
      } catch {
        return false;
      }
    },
    staleTime: 60 * 1000,
    retry: false,
  });

  const renderSidebarBody = (isMobile = false) => {
    const isCollapsed = !isMobile && collapsed;

    return (
      <div
        className={cn(
          'flex h-full flex-col justify-between bg-white/95 dark:bg-[#090B18]/92 backdrop-blur-2xl border-r border-slate-200/80 dark:border-slate-400/12 transition-all duration-200',
          isCollapsed ? 'w-[68px]' : 'w-[260px]'
        )}
      >
        <div>
          {/* Top Brand + Collapse */}
          <div
            className={cn(
              'flex h-14 items-center border-b border-slate-200/70 dark:border-slate-400/10',
              isCollapsed ? 'justify-center px-2' : 'justify-between px-4'
            )}
          >
            <Link
              href="/dashboard"
              onClick={() => setMobileOpen(false)}
              className="flex items-center min-w-0"
              title="ViralLens Dashboard"
            >
              <BrandLogo collapsed={isCollapsed} />
            </Link>

            {isMobile ? (
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/[0.06] dark:hover:text-slate-100 cursor-pointer"
                aria-label="Close navigation"
              >
                <X className="h-4 w-4" strokeWidth={1.75} />
              </button>
            ) : (
              !isCollapsed && (
                <button
                  type="button"
                  onClick={() => setCollapsed(true)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:text-slate-500 dark:hover:bg-white/[0.06] dark:hover:text-slate-200 transition-colors cursor-pointer"
                  aria-label="Collapse sidebar"
                  title="Collapse sidebar"
                >
                  <ChevronsLeft className="h-4 w-4" strokeWidth={1.75} />
                </button>
              )
            )}
          </div>

          {isCollapsed && (
            <div className="flex justify-center pt-2.5">
              <button
                type="button"
                onClick={() => setCollapsed(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:text-slate-500 dark:hover:bg-white/[0.06] dark:hover:text-slate-200 transition-colors cursor-pointer"
                aria-label="Expand sidebar"
                title="Expand sidebar"
              >
                <ChevronsRight className="h-4 w-4" strokeWidth={1.75} />
              </button>
            </div>
          )}

          {/* Private Workspace Pill */}
          {!isCollapsed && (
            <div className="px-3 pt-4 pb-1">
              <div className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-slate-50/90 dark:border-slate-400/12 dark:bg-[#060711]/70 px-3 py-2 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]">
                <div className="flex items-center gap-2 min-w-0">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-indigo-600 dark:text-cyan-400" strokeWidth={1.75} />
                  <span className="truncate text-xs font-medium text-slate-700 dark:text-slate-200">
                    Private Workspace
                  </span>
                </div>
                <span className="font-mono text-[9.5px] tracking-wider text-emerald-700 bg-emerald-50 border border-emerald-200 dark:text-emerald-400 dark:bg-emerald-500/10 dark:border-emerald-400/20 rounded-full px-2 py-0.5">
                  ISOLATED
                </span>
              </div>
            </div>
          )}

          {/* Navigation Links */}
          <nav className="p-2.5 space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active =
                pathname === item.href ||
                (item.href !== '/dashboard' && pathname.startsWith(`${item.href}/`));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  title={isCollapsed ? item.label : undefined}
                  className={cn(
                    'group relative flex items-center gap-3 rounded-xl py-2.5 text-sm font-medium transition-all duration-150',
                    isCollapsed ? 'justify-center px-2' : 'px-3',
                    active
                      ? 'bg-indigo-50/90 text-indigo-700 border border-indigo-200/70 shadow-2xs dark:bg-transparent dark:bg-gradient-to-r dark:from-indigo-500 dark:via-violet-500 dark:to-cyan-500 dark:text-white dark:border-white/15 dark:shadow-[0_4px_20px_rgba(99,102,241,0.35),inset_0_1px_0_rgba(255,255,255,0.22)]'
                      : 'border border-transparent text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/[0.045] dark:hover:text-slate-100'
                  )}
                >
                  {active && !isCollapsed && (
                    <span className="absolute left-0 top-2 bottom-2 w-0.5 rounded-full bg-indigo-600 dark:hidden" />
                  )}
                  <Icon
                    className={cn(
                      'h-4 w-4 shrink-0 transition-colors',
                      active
                        ? 'text-indigo-600 dark:text-white'
                        : 'text-slate-400 group-hover:text-slate-700 dark:text-slate-500 dark:group-hover:text-slate-300'
                    )}
                    strokeWidth={1.75}
                  />
                  {!isCollapsed && <span className="truncate">{item.label}</span>}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Bottom: Subtle RAG API Status */}
        <div className="border-t border-slate-200/70 dark:border-slate-400/10 p-3">
          {isCollapsed ? (
            <div
              className="flex justify-center py-1"
              title={
                healthOk === undefined
                  ? 'RAG API: Checking'
                  : healthOk
                  ? 'RAG API: Online'
                  : 'RAG API: Offline'
              }
            >
              <span
                className={cn(
                  'h-2 w-2 rounded-full',
                  healthOk === undefined
                    ? 'bg-amber-400 animate-pulse'
                    : healthOk
                    ? 'bg-emerald-500 dark:bg-emerald-400 dark:shadow-[0_0_10px_rgba(52,211,153,0.8)]'
                    : 'bg-rose-500 dark:bg-rose-400'
                )}
              />
            </div>
          ) : (
            <div className="flex items-center justify-between rounded-xl bg-slate-50/90 border border-slate-200/80 dark:bg-[#060711]/75 dark:border-slate-400/12 px-3 py-2">
              <span className="font-mono text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                RAG API
              </span>
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px]">
                <span
                  className={cn(
                    'h-1.5 w-1.5 rounded-full',
                    healthOk === undefined
                      ? 'bg-amber-400 animate-pulse'
                      : healthOk
                      ? 'bg-emerald-500 dark:bg-emerald-400 dark:shadow-[0_0_8px_rgba(52,211,153,0.85)]'
                      : 'bg-rose-500 dark:bg-rose-400'
                  )}
                />
                <span
                  className={
                    healthOk === undefined
                      ? 'text-amber-600 dark:text-amber-300'
                      : healthOk
                      ? 'text-emerald-700 dark:text-emerald-300'
                      : 'text-rose-600 dark:text-rose-300'
                  }
                >
                  {healthOk === undefined ? 'Checking' : healthOk ? 'Online' : 'Offline'}
                </span>
              </span>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Mobile Header */}
      <div className="lg:hidden sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-200/80 bg-white/90 dark:border-slate-400/12 dark:bg-[#090B18]/90 backdrop-blur-xl px-4">
        <Link href="/dashboard" className="flex items-center gap-2">
          <BrandLogo size="sm" />
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-white/[0.08] dark:hover:text-white cursor-pointer"
          aria-label="Open navigation"
        >
          <Menu className="h-5 w-5" strokeWidth={1.75} />
        </button>
      </div>

      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:block shrink-0 h-screen sticky top-0 z-20">
        {renderSidebarBody(false)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/35 dark:bg-[#04050B]/80 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 h-full">{renderSidebarBody(true)}</div>
        </div>
      )}
    </>
  );
}
