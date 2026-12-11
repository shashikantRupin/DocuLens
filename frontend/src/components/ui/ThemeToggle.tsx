'use client';

import React, { useSyncExternalStore } from 'react';
import { Moon, Sun } from 'lucide-react';
import { useTheme } from '@/hooks/useTheme';
import { cn } from '@/lib/utils';

const subscribeNoop = () => () => {};

interface ThemeToggleProps {
  className?: string;
  compact?: boolean;
}

export function ThemeToggle({ className, compact = false }: ThemeToggleProps) {
  const { theme, toggleTheme } = useTheme();
  const mounted = useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false
  );

  const isDark = mounted ? theme === 'dark' : true;

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200/90 bg-white/90 text-slate-700 shadow-xs hover:bg-slate-50 hover:border-indigo-300 hover:text-indigo-700 dark:border-slate-400/20 dark:bg-[#0C0E1D]/90 dark:text-slate-300 dark:hover:border-cyan-400/40 dark:hover:bg-white/[0.06] dark:hover:text-white transition-all duration-150 cursor-pointer',
        compact ? 'h-9 w-9' : 'h-9 px-3 text-xs font-medium',
        className
      )}
    >
      {!mounted ? (
        <span className="h-4 w-4" />
      ) : isDark ? (
        <>
          <Sun className="h-4 w-4 text-amber-300" strokeWidth={1.75} />
          {!compact && <span className="hidden sm:inline">Light</span>}
        </>
      ) : (
        <>
          <Moon className="h-4 w-4 text-indigo-600" strokeWidth={1.75} />
          {!compact && <span className="hidden sm:inline">Dark</span>}
        </>
      )}
    </button>
  );
}
