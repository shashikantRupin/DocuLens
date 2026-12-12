# DocuLens (ViralLens) — Private RAG Document Intelligence

A full-stack Retrieval-Augmented Generation (RAG) workspace for uploading private documents (**PDF**, **DOCX**, **TXT**), indexing text and tables into **MongoDB Atlas Vector Search**, and asking natural-language questions answered strictly from your active documents with verifiable page-level citations.

---

## Live Deployment

| Service | Platform | URL |
| --- | --- | --- |
| **Frontend** | Cloudflare Pages (Static Export) | https://a2f76b10.doculens-4u8.pages.dev |
| **Backend API** | Render | https://doculens-ulyb.onrender.com |

> **Note:** On Render's free tier, the backend may take ~30–50 seconds to wake up on the first request after inactivity.

---

## Key Features

- **Grounded AI Answers & Citations:** Strict context-only prompting with similarity-threshold filtering (`RAG_MIN_SCORE`), deterministic insufficient-evidence fallback, and clickable `[1]` citation pills linked to the exact source page and snippet.
- **Structure-Aware Ingestion:** Page-preserving PDF parsing (`pdfjs-dist`) with spatial table reconstruction to Markdown, DOCX heading/table extraction (`mammoth` + `cheerio`), and overlapping section-aware chunking.
- **Strict Tenant Isolation:** Every document, chunk, conversation, and `$vectorSearch` query enforces `userId` and `isActiveVersion: true` pre-filters.
- **Atomic Document Versioning:** Replacing a file processes the new version in isolation and switches active chunks atomically—failed uploads never corrupt the live version, and superseded vectors are purged cleanly.
- **Authentication & Recovery:** Registration, login, JWT Bearer + HTTP-only cookie sessions, CSRF protection, password change, and 6-digit OTP / link password reset via HTTPS email APIs (Brevo / Resend) or SMTP.
- **Prompt-Injection Defense:** Document excerpts are isolated as untrusted reference text inside `<document_context>` boundaries.

---

## Application Preview

### 1. Landing Page (Dark & Light Themes)
![Landing Page - Dark Mode](images/image1.png)

![Landing Page - Light Mode](images/image2.png)

### 2. Workspace Dashboard
Overview of indexed documents, active vector chunks, conversation threads, and quick upload.
![Workspace Dashboard](images/image3.png)

### 3. Document Management & Version Control
Drag-and-drop upload (`PDF`, `DOCX`, `TXT`), search/status filters, page inspection, and atomic version replacement.
![My Documents](images/image4.png)

### 4. Grounded AI Chat & Citations
Multi-document or scoped Q&A with verifiable source citations and an automatic insufficient-evidence fallback when a document does not contain the answer.
![AI Chat Workspace](images/image5.png)

### 5. Chat History Archive
Search, rename, resume, or delete past RAG conversation threads.
![Chat History](images/image6.png)

### 6. Account & Security Settings
Manage workspace profile details and update account passwords.
![Settings & Security](images/image7.png)

---

## Tech Stack

- **Frontend:** Next.js 16 (App Router, Static Export), React 19, TypeScript, Tailwind CSS v4, Radix UI, TanStack Query, React Hook Form, Zod, Lucide Icons, `react-markdown`.
- **Backend:** Node.js, Express 5, TypeScript, MongoDB Atlas & Mongoose, JWT + `bcryptjs`, Helmet, Rate Limiting, Multer, Zod.
- **AI & Parsing:** Groq (`openai/gpt-oss-120b`) for grounded answers, Google Gemini (`gemini-embedding-001`, 768 dimensions) for embeddings, MongoDB Atlas `$vectorSearch`, `pdfjs-dist`, `mammoth`, `cheerio`.
- **Testing:** Vitest, Supertest, `mongodb-memory-server`.

---

## Project Structure

```text
DocuLens/
├── frontend/                   # Next.js 16 static-export app (Cloudflare Pages)
│   ├── next.config.ts          # output: "export" -> frontend/out
│   └── src/
│       ├── app/                # Landing, auth flows, dashboard, documents/view, chat, history, settings
│       ├── features/           # ChatWorkspace, DocumentViewerPanel, DocumentDropzone, AuthenticatedPdfFrame
│       ├── hooks/              # AuthProvider, ThemeProvider
│       └── lib/                # API client (Bearer + cookie/CSRF + XHR upload progress)
├── backend/                    # Express 5 TypeScript API (Render)
│   ├── atlas-vector-index.json # MongoDB Atlas Vector Search index definition (768-dim cosine)
│   ├── src/
│   │   ├── config/             # Zod env validation, CORS origin checks, MongoDB connection
│   │   ├── middleware/         # Auth (JWT Bearer/cookie), CSRF, rate limiting, validation, error handler
│   │   ├── modules/            # auth, users, documents, documentVersions, conversations, messages, chat, dashboard
│   │   └── services/           # fileStorage, documentParser, documentChunking, embeddings, vectorSearch, ai, email
│   └── tests/                  # Parser/chunking unit tests & end-to-end API integration tests
└── images/                     # Application screenshots (image1.png – image7.png)
```

---

## Local Setup

### 1. Prerequisites
- Node.js 20+
- MongoDB Atlas cluster with a Vector Search index named `vector_index` on collection `documentchunks` using [`backend/atlas-vector-index.json`](backend/atlas-vector-index.json)
- API keys for **Groq** (`GROQ_API_KEY`) and **Google Gemini** (`GEMINI_API_KEY`)

### 2. Configure Environment Variables

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env.local
```

Key variables in `backend/.env`:
- `MONGO_URI` — MongoDB Atlas connection string
- `JWT_SECRET` — Strong secret (32+ characters)
- `GROQ_API_KEY`, `GEMINI_API_KEY` — LLM & embedding credentials
- `FRONTEND_URL` — `http://localhost:3000` (local) or your Cloudflare Pages URL (production)
- `BREVO_API_KEY` / `RESEND_API_KEY` *(for Render)* or `EMAIL_HOST` / `EMAIL_PORT` / `EMAIL_USER` / `EMAIL_PASS` *(local SMTP)*

Key variable in `frontend/.env.local`:
- `NEXT_PUBLIC_API_URL=http://localhost:5000/api`

### 3. Run Locally

```bash
# Terminal 1 — Backend (http://localhost:5000)
cd backend
npm install
npm run dev

# Terminal 2 — Frontend (http://localhost:3000)
cd frontend
npm install
npm run dev
```

### 4. Run Tests & Checks

```bash
# Backend tests & typecheck
cd backend
npm test
npm run typecheck

# Frontend lint & static export build
cd frontend
npm run lint
npm run build
```

---

## Deployment

- **Frontend (Cloudflare Pages):**
  - **Root directory:** `frontend`
  - **Framework preset:** `Next.js (Static HTML Export)`
  - **Build command:** `npx next build` (or `npm run build`)
  - **Build output directory:** `out`
  - **Environment variable:** `NEXT_PUBLIC_API_URL=https://doculens-ulyb.onrender.com/api`

- **Backend (Render):**
  - **Root directory:** `backend`
  - **Build command:** `npm install && npm run build`
  - **Start command:** `npm start`
  - **Environment variables:** `NODE_ENV=production`, `MONGO_URI`, `JWT_SECRET`, `GROQ_API_KEY`, `GEMINI_API_KEY`, `FRONTEND_URL`, `CORS_ORIGINS`, and `BREVO_API_KEY` or `RESEND_API_KEY` (Render's free tier blocks outbound SMTP ports `25`/`465`/`587`, so HTTPS email delivery over port `443` or SMTP port `2525` is supported out of the box).
