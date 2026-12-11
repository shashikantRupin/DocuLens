import Link from 'next/link';
import {
  ArrowRight,
  CheckCircle2,
  FileSearch,
  GitBranch,
  Lock,
  Quote,
  ShieldCheck,
  Sparkles,
  Table2,
} from 'lucide-react';

const FEATURES = [
  {
    icon: FileSearch,
    title: 'Precision PDF & Table Parsing',
    description:
      'Preserves exact page numbers and reconstructs multi-column tables into structured context before chunking and indexing.',
  },
  {
    icon: Quote,
    title: 'Verifiable Page Citations',
    description:
      'Every claim is anchored to numbered inline citations. Click any badge to open the source page and inspect the supporting snippet.',
  },
  {
    icon: ShieldCheck,
    title: 'Strict User Data Isolation',
    description:
      'User IDs and active-version flags are enforced inside MongoDB Atlas Vector Search pre-filters and every API endpoint.',
  },
  {
    icon: GitBranch,
    title: 'Atomic Document Versioning',
    description:
      'Replace documents safely. New versions are processed and validated before atomically switching active chunks and purging stale embeddings.',
  },
  {
    icon: Lock,
    title: 'Prompt-Injection Hardening',
    description:
      'Uploaded files are isolated as untrusted reference text inside delimiter boundaries so adversarial instructions cannot hijack answers.',
  },
  {
    icon: Table2,
    title: 'Accuracy Over Guesswork',
    description:
      'Relevance thresholds and strict grounding rules prevent hallucinations when documents lack sufficient evidence.',
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-white text-slate-900 flex flex-col">
      {/* Navigation */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white">
              <Sparkles className="h-4 w-4" />
            </div>
            <span className="text-lg font-bold tracking-tight">ViralLens</span>
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a href="#features" className="hover:text-slate-900 transition-colors">
              Architecture
            </a>
            <a href="#workflow" className="hover:text-slate-900 transition-colors">
              RAG Workflow
            </a>
          </nav>

          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="rounded-lg px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 transition-colors"
            >
              Log in
            </Link>
            <Link
              href="/signup"
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-xs hover:bg-blue-700 transition-colors"
            >
              Get Started
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <main className="flex-1">
        <section className="relative overflow-hidden border-b border-slate-100 bg-gradient-to-b from-slate-50 to-white py-20 lg:py-28">
          <div className="mx-auto max-w-6xl px-6">
            <div className="mx-auto max-w-3xl text-center">
              <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3.5 py-1 text-xs font-semibold text-blue-700">
                <ShieldCheck className="h-3.5 w-3.5" />
                Private RAG Document Workspace
              </div>

              <h1 className="text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl lg:text-6xl">
                Chat with your documents,{' '}
                <span className="text-blue-600">backed by exact page citations.</span>
              </h1>

              <p className="mt-6 text-lg leading-relaxed text-slate-600">
                Upload PDFs, DOCX, and TXT files into your isolated workspace. ViralLens indexes
                text and tables using MongoDB Atlas Vector Search and delivers grounded answers you
                can verify with a single click.
              </p>

              <div className="mt-9 flex flex-col sm:flex-row items-center justify-center gap-3.5">
                <Link
                  href="/signup"
                  className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-lg bg-blue-600 px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 transition-colors"
                >
                  Create Free Account
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/login"
                  className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-6 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
                >
                  Sign In to Workspace
                </Link>
              </div>
            </div>

            {/* Interactive Preview Card */}
            <div className="mt-16 rounded-2xl border border-slate-200 bg-white shadow-xl overflow-hidden">
              <div className="flex items-center gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3">
                <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
                <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
                <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
                <span className="ml-3 text-xs font-medium text-slate-500">
                  ViralLens Workspace — EmployeeHandbook.pdf
                </span>
              </div>

              <div className="grid md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-200">
                <div className="p-6 space-y-4">
                  <div className="ml-auto max-w-sm rounded-2xl rounded-tr-xs bg-blue-600 px-4 py-2.5 text-sm text-white">
                    How many paid vacation days do full-time employees earn in year one?
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1 text-emerald-600 font-medium">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Query Contextualized
                    </span>
                    <span className="inline-flex items-center gap-1 text-emerald-600 font-medium">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Active Version Filtered
                    </span>
                    <span className="inline-flex items-center gap-1 text-emerald-600 font-medium">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Grounded Answer
                    </span>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-sm text-slate-700 space-y-2">
                    <p>
                      During the first 90 days of employment, employees do not accrue vacation. Over
                      the remaining nine months of the first year, full-time employees earn{' '}
                      <strong className="text-slate-900">10 days (two weeks)</strong> of paid
                      vacation{' '}
                      <span className="inline-flex items-center rounded bg-blue-100 px-1.5 py-0.5 text-xs font-semibold text-blue-700">
                        1
                      </span>
                      .
                    </p>
                    <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500">
                      <span>Source: EmployeeHandbook.pdf · Page 15</span>
                      <span className="font-medium text-blue-600">Inspect Citation →</span>
                    </div>
                  </div>
                </div>

                <div className="p-6 bg-slate-50/50">
                  <div className="flex items-center justify-between text-xs text-slate-500 mb-3">
                    <span className="font-semibold text-slate-700">Document Page Preview</span>
                    <span>Page 15 / 28</span>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-white p-4 text-xs leading-relaxed text-slate-600 space-y-2.5 shadow-2xs">
                    <p className="rounded bg-amber-100/80 px-2 py-1.5 text-slate-900 border-l-2 border-amber-500">
                      During the first 90 days of employment full- and part-time employees will not
                      earn Vacation benefits. During the remaining nine months of first year
                      employment, a full-time employee will earn two weeks (10 days) of paid
                      Vacation.
                    </p>
                    <p className="text-slate-400">
                      Full-time employees will continue to earn two weeks (10 days) of Vacation
                      during the second year of employment...
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Features Grid */}
        <section id="features" className="py-20 bg-white">
          <div className="mx-auto max-w-6xl px-6">
            <div className="max-w-2xl">
              <h2 className="text-3xl font-bold tracking-tight text-slate-900">
                Engineered for retrieval accuracy and privacy
              </h2>
              <p className="mt-3 text-base text-slate-600">
                Built from the ground up with isolated MongoDB Atlas Vector Search, structured table
                extraction, and atomic version control.
              </p>
            </div>

            <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map((feature) => {
                const Icon = feature.icon;
                return (
                  <div
                    key={feature.title}
                    className="rounded-xl border border-slate-200 bg-white p-6 transition-shadow hover:shadow-md"
                  >
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="mt-4 text-base font-semibold text-slate-900">{feature.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-slate-600">
                      {feature.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Workflow Section */}
        <section id="workflow" className="border-t border-slate-200 bg-slate-50 py-16">
          <div className="mx-auto max-w-6xl px-6">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 text-center">
              How ViralLens works end-to-end
            </h2>
            <div className="mt-10 grid gap-6 md:grid-cols-4">
              {[
                ['01', 'Upload & Validate', 'Drag and drop PDF, DOCX, or TXT files with strict type and size validation.'],
                ['02', 'Extract & Chunk', 'Parse pages, reconstruct tables into Markdown, and build overlapping chunks.'],
                ['03', 'Vector Index', 'Generate 768-dim Gemini embeddings and store them with userId & active-version metadata.'],
                ['04', 'Grounded Chat', 'Retrieve top matches, enforce relevance thresholds, and cite exact page numbers.'],
              ].map(([step, heading, body]) => (
                <div key={step} className="rounded-xl border border-slate-200 bg-white p-5">
                  <span className="text-xs font-bold text-blue-600">{step}</span>
                  <h3 className="mt-2 font-semibold text-slate-900">{heading}</h3>
                  <p className="mt-1.5 text-sm text-slate-600">{body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white py-8">
        <div className="mx-auto max-w-6xl px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-slate-500">
          <span>ViralLens — Private AI Document Intelligence</span>
          <div className="flex items-center gap-6">
            <Link href="/login" className="hover:text-slate-900">
              Log in
            </Link>
            <Link href="/signup" className="hover:text-slate-900">
              Create account
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
