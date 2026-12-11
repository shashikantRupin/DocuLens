import Link from 'next/link';
import { FileText, Lock, ShieldCheck, Sparkles, CheckCircle2 } from 'lucide-react';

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
    <div className="min-h-screen grid lg:grid-cols-2 bg-white">
      {/* Left Form Panel */}
      <div className="flex flex-col justify-between px-6 py-8 sm:px-12 lg:px-16">
        <div className="flex items-center justify-between">
          <Link href="/" className="inline-flex items-center gap-2.5 group">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600 text-white shadow-xs">
              <Sparkles className="h-5 w-5" />
            </div>
            <span className="text-lg font-bold tracking-tight text-slate-900">ViralLens</span>
          </Link>
        </div>

        <div className="mx-auto w-full max-w-md py-10">
          <div className="mb-8">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">{title}</h1>
            <p className="mt-2 text-sm text-slate-500">{subtitle}</p>
          </div>
          {children}
        </div>

        <p className="text-xs text-slate-400">
          Protected with HTTP-only JWT sessions, bcrypt hashing, and isolated vector retrieval.
        </p>
      </div>

      {/* Right Branded Showcase Panel */}
      <div className="hidden lg:flex relative flex-col justify-between overflow-hidden bg-gradient-to-br from-blue-600 via-blue-700 to-indigo-900 p-12 text-white">
        <div className="absolute inset-0 opacity-15 bg-[radial-gradient(#ffffff_1px,transparent_1px)] [background-size:24px_24px]" />

        <div className="relative z-10 flex items-center justify-end">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-medium backdrop-blur-xs border border-white/15">
            <ShieldCheck className="h-3.5 w-3.5" />
            Zero Cross-Tenant Leakage
          </span>
        </div>

        <div className="relative z-10 my-auto flex flex-col items-center">
          <div className="grid grid-cols-3 gap-4 max-w-sm w-full mb-10">
            <div className="rounded-2xl bg-white/10 border border-white/15 p-5 flex items-center justify-center backdrop-blur-xs">
              <FileText className="h-7 w-7 text-blue-100" />
            </div>
            <div className="rounded-2xl bg-white/20 border border-white/25 p-6 flex items-center justify-center shadow-lg scale-105 backdrop-blur-xs">
              <Sparkles className="h-9 w-9 text-white" />
            </div>
            <div className="rounded-2xl bg-white/10 border border-white/15 p-5 flex items-center justify-center backdrop-blur-xs">
              <Lock className="h-7 w-7 text-blue-100" />
            </div>
          </div>
        </div>

        <div className="relative z-10 max-w-md">
          <h2 className="text-xl font-semibold tracking-tight">{headline}</h2>
          <p className="mt-2 text-sm leading-relaxed text-blue-100">{description}</p>
          <div className="mt-6 flex flex-wrap items-center gap-5 text-xs font-medium text-blue-100">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-300" />
              Page-Level Citations
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-300" />
              Atomic Versioning
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-300" />
              Prompt-Injection Guard
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
