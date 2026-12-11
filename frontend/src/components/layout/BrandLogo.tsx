import React from 'react';
import { Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';

interface BrandLogoProps {
  collapsed?: boolean;
  size?: 'sm' | 'md';
  className?: string;
}

export function BrandLogo({ collapsed = false, size = 'md', className }: BrandLogoProps) {
  const iconBox = size === 'sm' ? 'h-7 w-7 rounded-lg' : 'h-8 w-8 rounded-xl';
  const iconSize = size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4';

  return (
    <div className={cn('flex items-center gap-2.5 min-w-0 group', className)}>
      <div
        className={cn(
          'relative flex shrink-0 items-center justify-center bg-gradient-to-br from-indigo-600 via-violet-600 to-indigo-500 dark:from-indigo-500 dark:via-violet-500 dark:to-cyan-400 text-white shadow-[0_4px_16px_rgba(79,70,229,0.3)] dark:shadow-[0_0_24px_rgba(99,102,241,0.45),0_0_12px_rgba(56,189,248,0.28)] ring-1 ring-white/25 transition-transform duration-200 group-hover:scale-105',
          iconBox
        )}
      >
        <div className="pointer-events-none absolute inset-0 rounded-[inherit] bg-gradient-to-t from-transparent to-white/20" />
        <Sparkles className={cn('relative z-10', iconSize)} strokeWidth={2} />
      </div>
      {!collapsed && (
        <div className="min-w-0 flex flex-col">
          <span className="truncate text-sm font-semibold tracking-tight text-slate-900 dark:text-slate-50 leading-none">
            ViralLens
          </span>
          <span className="mt-1 truncate font-mono text-[9.5px] tracking-[0.16em] text-indigo-600/85 dark:text-cyan-300/80 uppercase leading-none">
            RAG Intelligence
          </span>
        </div>
      )}
    </div>
  );
}
