import Link from 'next/link';
import { CheckCircle2, FileText, Lock, ShieldCheck, Sparkles } from 'lucide-react';
import { BrandLogo } from '@/components/layout/BrandLogo';
import { ThemeToggle } from '@/components/ui/ThemeToggle';

interface AuthSplitLayoutProps {
  title: string;
  subtitle: string;
  headline: string;
  description: string;
  children: React.ReactNode;
}

export function AuthSplitLayout({
  title,
  subtitle,
  headline,
  description,
  children,
}: AuthSplitLayoutProps) {
  return (
    <div className="min-h-screen grid lg:grid-cols-12 bg-[#F5F6FB] text-slate-900 dark:bg-[#060711] dark:text-slate-50">
      {/* Left Branded Showcase Panel */}
      <div className="hidden lg:flex lg:col-span-5 relative flex-col justify-between overflow-hidden border-r border-slate-200/80 bg-gradient-to-br from-[#EEF0FF] via-[#F6F7FD] to-[#EBF5FF] dark:border-slate-400/12 dark:bg-none dark:bg-[#060711] p-10 xl:p-12">
        <div className="pointer-events-none absolute inset-0 bg-grid-pattern opacity-75" />
        <div className="pointer-events-none absolute -top-24 -left-24 h-96 w-96 rounded-full bg-indigo-400/15 dark:bg-indigo-600/18 blur-[130px]" />
        <div className="pointer-events-none absolute top-1/2 -right-20 h-80 w-80 rounded-full bg-sky-400/15 dark:bg-cyan-500/12 blur-[120px]" />
        <div className="pointer-events-none absolute bottom-0 left-1/4 h-80 w-80 rounded-full bg-violet-400/15 dark:bg-violet-600/14 blur-[130px]" />

        <div className="relative z-10 flex items-center justify-between">
          <Link href="/" className="inline-flex items-center">
            <BrandLogo />
          </Link>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-white/80 px-3 py-1 font-mono text-[11px] text-indigo-700 dark:border-cyan-400/25 dark:bg-cyan-500/10 dark:text-cyan-200 backdrop-blur-md">
            <ShieldCheck className="h-3.5 w-3.5 text-indigo-600 dark:text-cyan-300" strokeWidth={1.75} />
            USER ISOLATED
          </span>
        </div>

        {/* Visual RAG Architecture Preview */}
        <div className="relative z-10 my-auto py-8 space-y-6">
          <div className="grid grid-cols-3 gap-3 max-w-xs mx-auto">
            <div className="glass-surface rounded-2xl p-4 flex items-center justify-center">
              <FileText className="h-6 w-6 text-indigo-600 dark:text-cyan-300" strokeWidth={1.75} />
            </div>
            <div className="rounded-2xl border border-indigo-300/70 bg-gradient-to-br from-indigo-600 via-violet-600 to-indigo-500 dark:border-cyan-400/35 dark:from-indigo-500/25 dark:via-violet-500/20 dark:to-cyan-500/25 p-5 flex items-center justify-center shadow-[0_12px_32px_rgba(79,70,229,0.28)] dark:shadow-[0_0_36px_rgba(56,189,248,0.24)] scale-105 backdrop-blur-xl">
              <Sparkles className="h-8 w-8 text-white dark:text-cyan-200" strokeWidth={1.75} />
            </div>
            <div className="glass-surface rounded-2xl p-4 flex items-center justify-center">
              <Lock className="h-6 w-6 text-violet-600 dark:text-violet-300" strokeWidth={1.75} />
            </div>
          </div>

          <div className="glass-surface rounded-2xl p-4 max-w-sm mx-auto space-y-2.5">
            <div className="flex items-center justify-between font-mono text-[10px] text-slate-500 dark:text-slate-400">
              <span>VECTOR RETRIEVAL PIPELINE</span>
              <span className="text-emerald-600 dark:text-emerald-300 font-semibold">GROUNDED</span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Every query runs inside a user-scoped{' '}
              <code className="font-mono text-indigo-600 dark:text-cyan-300">userId</code> +{' '}
              <code className="font-mono text-indigo-600 dark:text-cyan-300">isActiveVersion</code>{' '}
              vector filter before generating citations.
            </p>
          </div>
        </div>

        <div className="relative z-10 max-w-md space-y-4">
          <h2 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            {headline}
          </h2>
          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">{description}</p>
          <div className="flex flex-wrap items-center gap-4 pt-1 text-xs font-medium text-slate-700 dark:text-slate-300">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" strokeWidth={2} />
              Page-Level Citations
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" strokeWidth={2} />
              Atomic Versioning
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" strokeWidth={2} />
              Prompt-Injection Guard
            </span>
          </div>
        </div>
      </div>

      {/* Right Auth Form Panel */}
      <div className="relative lg:col-span-7 flex flex-col justify-between px-6 py-8 sm:px-12">
        <div className="pointer-events-none absolute top-0 right-0 h-96 w-96 rounded-full bg-indigo-400/[0.06] dark:bg-cyan-500/[0.06] blur-[130px]" />

        <div className="relative z-10 flex items-center justify-between gap-3">
          <Link href="/" className="lg:hidden inline-flex items-center">
            <BrandLogo />
          </Link>
          <div className="flex items-center gap-3 ml-auto">
            <Link
              href="/"
              className="text-xs font-medium text-slate-500 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-cyan-300 transition-colors"
            >
              ← Back to overview
            </Link>
            <ThemeToggle />
          </div>
        </div>

        <div className="relative z-10 mx-auto w-full max-w-md py-8">
          <div className="glass-surface rounded-2xl p-6 sm:p-8">
            <div className="mb-6">
              <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
                {title}
              </h1>
              <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">{subtitle}</p>
            </div>
            {children}
          </div>
        </div>

        <p className="relative z-10 text-center lg:text-left font-mono text-[11px] text-slate-500">
          Protected with HTTP-only JWT cookies, CSRF tokens, and bcrypt password hashing.
        </p>
      </div>
    </div>
  );
}
