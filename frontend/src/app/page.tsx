'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  CheckCircle2,
  FileSearch,
  FileText,
  GitBranch,
  Loader2,
  Lock,
  Quote,
  ShieldCheck,
  Sparkles,
  Table2,
} from 'lucide-react';
import { BrandLogo } from '@/components/layout/BrandLogo';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { useAuth } from '@/hooks/useAuth';

const FEATURES = [
  {
    icon: FileSearch,
    title: 'Precision PDF & Table Parsing',
    description:
      'Preserves exact page numbers and reconstructs multi-column PDF and DOCX tables into structured Markdown before chunking.',
    span: 'lg:col-span-2',
    accent:
      'text-sky-600 bg-sky-50 border-sky-200 dark:text-cyan-300 dark:bg-cyan-500/12 dark:border-cyan-400/25',
  },
  {
    icon: Quote,
    title: 'Verifiable Page Citations',
    description:
      'Every factual claim links to numbered inline citations. Click any badge to inspect the exact source page and passage.',
    span: 'lg:col-span-1',
    accent:
      'text-amber-600 bg-amber-50 border-amber-200 dark:text-amber-300 dark:bg-amber-500/12 dark:border-amber-400/25',
  },
  {
    icon: ShieldCheck,
    title: 'Strict User Data Isolation',
    description:
      'User IDs and active-version flags are enforced inside MongoDB Atlas Vector Search pre-filters and every API endpoint.',
    span: 'lg:col-span-1',
    accent:
      'text-emerald-600 bg-emerald-50 border-emerald-200 dark:text-emerald-300 dark:bg-emerald-500/12 dark:border-emerald-400/25',
  },
  {
    icon: GitBranch,
    title: 'Atomic Document Versioning',
    description:
      'Replace documents safely. New versions are parsed and embedded before atomically switching active chunks and purging stale vectors.',
    span: 'lg:col-span-2',
    accent:
      'text-violet-600 bg-violet-50 border-violet-200 dark:text-violet-300 dark:bg-violet-500/12 dark:border-violet-400/25',
  },
  {
    icon: Lock,
    title: 'Prompt-Injection Hardening',
    description:
      'Uploaded files are isolated as untrusted reference text inside sanitized boundaries so embedded instructions cannot hijack answers.',
    span: 'lg:col-span-1',
    accent:
      'text-rose-600 bg-rose-50 border-rose-200 dark:text-rose-300 dark:bg-rose-500/12 dark:border-rose-400/25',
  },
  {
    icon: Table2,
    title: 'Grounded Over Guesswork',
    description:
      'Similarity thresholds and strict grounding instructions prevent hallucinations whenever your documents lack sufficient evidence.',
    span: 'lg:col-span-2',
    accent:
      'text-indigo-600 bg-indigo-50 border-indigo-200 dark:text-indigo-300 dark:bg-indigo-500/15 dark:border-indigo-400/25',
  },
];

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Upload & Validate',
    body: 'Drag and drop PDF, DOCX, or TXT files (up to 15 MB) with magic-byte and MIME validation.',
  },
  {
    step: '02',
    title: 'Extract & Chunk',
    body: 'Parse per-page text, reconstruct aligned columns into Markdown tables, and build overlapping chunks.',
  },
  {
    step: '03',
    title: 'Vector Index',
    body: 'Generate 768-dim Gemini embeddings stored with userId and active-version metadata in Atlas.',
  },
  {
    step: '04',
    title: 'Grounded Chat',
    body: 'Contextualize follow-ups, enforce relevance thresholds, and answer with clickable page citations.',
  },
];

export default function LandingPage() {
  const router = useRouter();
  const { user, isLoading } = useAuth();

  useEffect(() => {
    if (!isLoading && user) {
      router.replace('/dashboard');
    }
  }, [isLoading, user, router]);

  if (user) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#F5F6FB] dark:bg-[#060711] text-slate-500 dark:text-slate-400 gap-3">
        <Loader2 className="h-6 w-6 animate-spin text-indigo-600 dark:text-cyan-400" />
        <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
          Redirecting to your dashboard...
        </p>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen bg-[#F5F6FB] text-slate-900 dark:bg-[#060711] dark:text-slate-50 flex flex-col overflow-x-hidden">
      {/* Multi-tone Ambient Backdrops */}
      <div className="pointer-events-none fixed inset-0 z-0">
        <div className="absolute -top-48 left-1/2 -translate-x-1/2 h-[640px] w-[960px] rounded-full bg-indigo-400/[0.12] dark:bg-indigo-600/[0.11] blur-[150px]" />
        <div className="absolute top-1/4 -left-32 h-[420px] w-[420px] rounded-full bg-sky-400/[0.09] dark:bg-cyan-500/[0.07] blur-[130px]" />
        <div className="absolute bottom-0 right-0 h-[440px] w-[440px] rounded-full bg-violet-400/[0.1] dark:bg-violet-600/[0.09] blur-[140px]" />
      </div>

      {/* Navigation */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/80 dark:border-slate-400/12 dark:bg-[#060711]/80 backdrop-blur-2xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 gap-3">
          <Link href="/" className="flex items-center shrink-0">
            <BrandLogo />
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-400">
            <a href="#features" className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors">
              Architecture
            </a>
            <a href="#workflow" className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors">
              RAG Workflow
            </a>
          </nav>

          <div className="flex items-center gap-2 sm:gap-2.5">
            <ThemeToggle />
            <Link
              href="/login"
              className="rounded-xl px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-white/[0.06] dark:hover:text-white transition-colors"
            >
              Log in
            </Link>
            <Link
              href="/signup"
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 via-violet-600 to-indigo-500 dark:from-indigo-500 dark:via-violet-500 dark:to-cyan-500 px-4 py-2 text-sm font-medium text-white shadow-[0_4px_16px_rgba(79,70,229,0.28)] dark:shadow-[0_4px_20px_rgba(99,102,241,0.35),inset_0_1px_0_rgba(255,255,255,0.2)] border border-indigo-500/30 dark:border-white/15 hover:brightness-110 transition-all"
            >
              Get Started
              <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
            </Link>
          </div>
        </div>
      </header>

      <main className="relative z-10 flex-1">
        {/* Hero Section */}
        <section className="relative border-b border-slate-200/70 dark:border-slate-400/10 bg-grid-pattern py-20 lg:py-28">
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-transparent via-[#F5F6FB]/50 to-[#F5F6FB] dark:via-[#060711]/45 dark:to-[#060711]" />

          <div className="relative mx-auto max-w-6xl px-6">
            <div className="mx-auto max-w-3xl text-center">
              <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-white/90 px-3.5 py-1.5 text-xs font-medium text-indigo-700 shadow-2xs dark:border-cyan-400/25 dark:bg-cyan-500/10 dark:text-cyan-200 backdrop-blur-md dark:shadow-[0_0_24px_rgba(56,189,248,0.12)]">
                <Sparkles className="h-3.5 w-3.5 text-indigo-600 dark:text-cyan-300" strokeWidth={1.75} />
                <span>Private RAG Document Intelligence</span>
              </div>

              <h1 className="text-4xl font-semibold tracking-tight text-slate-900 dark:text-slate-50 sm:text-5xl lg:text-6xl leading-[1.08]">
                Chat with your documents,{' '}
                <span className="aurora-text">backed by exact page citations.</span>
              </h1>

              <p className="mt-6 text-base sm:text-lg leading-relaxed text-slate-600 dark:text-slate-400 max-w-2xl mx-auto">
                Upload PDF, DOCX, and TXT files into your isolated workspace. ViralLens parses
                pages and tables, indexes active versions in MongoDB Atlas Vector Search, and
                delivers grounded answers you can verify in one click.
              </p>

              <div className="mt-9 flex flex-col sm:flex-row items-center justify-center gap-3.5">
                <Link
                  href="/signup"
                  className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 via-violet-600 to-indigo-500 dark:from-indigo-500 dark:via-violet-500 dark:to-cyan-500 px-6 py-3 text-sm font-semibold text-white shadow-[0_6px_24px_rgba(79,70,229,0.28)] dark:shadow-[0_6px_28px_rgba(99,102,241,0.38),inset_0_1px_0_rgba(255,255,255,0.2)] border border-indigo-500/30 dark:border-white/15 hover:brightness-110 transition-all"
                >
                  Create Free Account
                  <ArrowRight className="h-4 w-4" strokeWidth={2} />
                </Link>
                <Link
                  href="/login"
                  className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-6 py-3 text-sm font-semibold text-slate-700 shadow-2xs hover:border-indigo-300 hover:bg-slate-50 hover:text-slate-900 dark:border-slate-400/25 dark:bg-[#0C0E1D]/85 dark:text-slate-200 dark:hover:border-cyan-400/45 dark:hover:bg-white/[0.06] dark:hover:text-white transition-all"
                >
                  Sign In to Workspace
                </Link>
              </div>
            </div>

            {/* Product Preview Card */}
            <div className="mt-16 rounded-2xl border border-slate-200/90 bg-white shadow-[0_24px_70px_rgba(15,23,42,0.1)] dark:border-slate-400/20 dark:bg-[#080A16] dark:bg-gradient-to-b dark:from-[#101328]/90 dark:to-[#080A16]/95 backdrop-blur-2xl dark:shadow-[0_28px_90px_rgba(0,0,0,0.7),0_0_50px_rgba(56,189,248,0.08),inset_0_1px_0_rgba(255,255,255,0.08)] overflow-hidden">
              <div className="flex items-center justify-between border-b border-slate-200/80 bg-slate-50/90 dark:border-slate-400/12 dark:bg-[#060711]/85 px-4 py-3">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-rose-400/80 dark:bg-rose-500/60" />
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80 dark:bg-amber-400/60" />
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/80 dark:bg-emerald-400/60" />
                  <span className="ml-3 font-mono text-xs text-slate-500 dark:text-slate-400">
                    ViralLens Workspace · EmployeeHandbook.pdf
                  </span>
                </div>
                <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 font-mono text-[10px] text-emerald-700 dark:border-emerald-400/25 dark:bg-emerald-500/10 dark:text-emerald-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400 dark:shadow-[0_0_8px_rgba(52,211,153,0.9)]" />
                  ACTIVE VERSION v1
                </span>
              </div>

              <div className="grid md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-200/80 dark:divide-slate-400/12">
                <div className="p-6 space-y-5">
                  <div className="ml-auto max-w-sm rounded-2xl rounded-tr-xs bg-gradient-to-r from-indigo-600 via-violet-600 to-indigo-500 dark:from-indigo-500 dark:via-violet-500 dark:to-cyan-500 px-4 py-2.5 text-sm text-white shadow-[0_6px_20px_rgba(79,70,229,0.25)] dark:shadow-[0_6px_22px_rgba(99,102,241,0.32)] border border-white/15">
                    How many paid vacation days do full-time employees earn in year one?
                  </div>

                  <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-300">
                      <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={2} /> Query Contextualized
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-indigo-700 dark:text-cyan-300">
                      <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={2} /> Active Version Filtered
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-violet-700 dark:text-violet-300">
                      <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={2} /> Grounded Answer
                    </span>
                  </div>

                  <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 dark:border-slate-400/15 dark:bg-[#060711]/75 p-4 text-sm text-slate-700 dark:text-slate-300 space-y-3 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
                    <p className="leading-relaxed">
                      During the first 90 days of employment, employees do not accrue vacation. Over
                      the remaining nine months of the first year, full-time employees earn{' '}
                      <strong className="text-slate-900 dark:text-white font-semibold">
                        10 days (two weeks)
                      </strong>{' '}
                      of paid vacation{' '}
                      <span className="inline-flex items-center rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-indigo-700 dark:border-cyan-400/35 dark:bg-cyan-500/15 dark:text-cyan-200">
                        [1]
                      </span>
                      .
                    </p>
                    <div className="pt-3 border-t border-slate-200/80 dark:border-slate-400/12 flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-1.5 font-mono text-slate-500 dark:text-slate-400">
                        <FileText className="h-3.5 w-3.5 text-indigo-600 dark:text-cyan-400" strokeWidth={1.75} />
                        EmployeeHandbook.pdf · Page 15
                      </span>
                      <span className="font-medium text-indigo-600 dark:text-cyan-300">
                        Inspect Citation →
                      </span>
                    </div>
                  </div>
                </div>

                <div className="p-6 bg-slate-50/55 dark:bg-[#060711]/55 space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      Document Page Preview
                    </span>
                    <span className="font-mono text-slate-500 dark:text-slate-400">Page 15 / 28</span>
                  </div>
                  <div className="rounded-xl border border-slate-200/85 bg-white dark:border-slate-400/15 dark:bg-[#0C0E1D]/85 p-4 text-xs leading-relaxed text-slate-600 dark:text-slate-400 space-y-3">
                    <div className="flex items-center justify-between font-mono text-[10px] text-slate-400 dark:text-slate-500">
                      <span>CHUNK #14 · SECTION: PAID TIME OFF</span>
                      <span className="rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-amber-800 dark:border-amber-400/25 dark:bg-amber-500/12 dark:text-amber-200">
                        MATCHED SOURCE
                      </span>
                    </div>
                    <p className="rounded-lg bg-amber-50/90 px-3 py-2 text-amber-950 border-l-2 border-amber-500 dark:bg-amber-500/10 dark:text-amber-100 dark:border-amber-400">
                      During the first 90 days of employment full- and part-time employees will not
                      earn Vacation benefits. During the remaining nine months of first year
                      employment, a full-time employee will earn two weeks (10 days) of paid
                      Vacation.
                    </p>
                    <p className="text-slate-400 dark:text-slate-500">
                      Full-time employees will continue to earn two weeks (10 days) of Vacation
                      during the second year of employment...
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Architecture Bento Grid */}
        <section id="features" className="py-20 lg:py-24">
          <div className="mx-auto max-w-6xl px-6">
            <div className="max-w-2xl">
              <p className="font-mono text-xs uppercase tracking-[0.18em] text-indigo-600 dark:text-cyan-400">
                Core Architecture
              </p>
              <h2 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
                Engineered for retrieval accuracy and privacy
              </h2>
              <p className="mt-3 text-base text-slate-600 dark:text-slate-400">
                Built from the ground up with isolated MongoDB Atlas Vector Search, spatial table
                extraction, and atomic document version control.
              </p>
            </div>

            <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map((feature) => {
                const Icon = feature.icon;
                return (
                  <div
                    key={feature.title}
                    className={`glass-surface glass-surface-hover rounded-2xl p-6 ${feature.span}`}
                  >
                    <div
                      className={`flex h-10 w-10 items-center justify-center rounded-xl border ${feature.accent}`}
                    >
                      <Icon className="h-5 w-5" strokeWidth={1.75} />
                    </div>
                    <h3 className="mt-4 text-base font-semibold tracking-tight text-slate-900 dark:text-slate-50">
                      {feature.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                      {feature.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Workflow Section */}
        <section
          id="workflow"
          className="border-t border-slate-200/80 bg-white/60 dark:border-slate-400/10 dark:bg-[#0A0C1B]/55 py-20"
        >
          <div className="mx-auto max-w-6xl px-6">
            <div className="text-center max-w-xl mx-auto">
              <p className="font-mono text-xs uppercase tracking-[0.18em] text-indigo-600 dark:text-cyan-400">
                RAG Pipeline
              </p>
              <h2 className="mt-2 text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
                How ViralLens works end-to-end
              </h2>
            </div>
            <div className="mt-12 grid gap-5 md:grid-cols-4">
              {WORKFLOW_STEPS.map((item) => (
                <div
                  key={item.step}
                  className="glass-surface glass-surface-hover rounded-2xl p-5 flex flex-col justify-between"
                >
                  <div>
                    <span className="inline-flex items-center rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 font-mono text-xs font-semibold text-indigo-700 dark:border-cyan-400/25 dark:bg-cyan-500/10 dark:text-cyan-300">
                      {item.step}
                    </span>
                    <h3 className="mt-3.5 text-base font-semibold text-slate-900 dark:text-slate-50">
                      {item.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                      {item.body}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="relative z-10 border-t border-slate-200/80 bg-white dark:border-slate-400/10 dark:bg-[#060711] py-8">
        <div className="mx-auto max-w-6xl px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-2.5">
            <BrandLogo size="sm" />
            <span className="text-slate-500 hidden sm:inline">· Private AI Document Intelligence</span>
          </div>
          <div className="flex items-center gap-6">
            <Link href="/login" className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors">
              Log in
            </Link>
            <Link href="/signup" className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors">
              Create account
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
