# ViralLens — Chat With Your Documents

ViralLens is a production-minded SaaS RAG (Retrieval-Augmented Generation) application that lets users upload private documents (PDF, DOCX, TXT), index their text and tables in MongoDB Atlas Vector Search, and ask natural-language questions answered strictly from their own active document versions with verifiable page-level citations.

---

## 1. Project Overview

Many document chat demos sacrifice accuracy, privacy boundaries, or version integrity. ViralLens is architected around six core principles:
1. **Accuracy over confident hallucinations**: Strict grounding prompts, configurable similarity thresholds, and a deterministic insufficient-evidence fallback.
2. **Complete user data isolation**: Ownership checks on every document/conversation endpoint plus mandatory `userId` pre-filters inside Atlas `$vectorSearch`.
3. **Verifiable citations**: Every factual answer links to the source document, page number, chunk reference, and highlighted snippet.
4. **Atomic document version management**: Document replacements process in isolation and switch atomically; failed replacements never corrupt the active version, and obsolete chunks/embeddings are purged.
5. **Reliable cascading deletion**: Deleting a document removes its stored file(s), metadata, version records, chunks, embeddings, and conversation links idempotently.
6. **Prompt-injection resilience**: Uploaded documents are treated as untrusted reference text inside sanitized `<document_context>` delimiters.

---

## 2. Features

- **Authentication & Recovery**: Registration, login, logout, HTTP-only JWT cookie sessions, double-submit CSRF protection, `bcrypt` (12 rounds) password hashing, strong password rules, change password, email verification, and single-use 15-minute SHA-256 hashed forgot/reset password tokens via Gmail SMTP (Nodemailer).
- **Document Management**: Drag-and-drop upload with XHR progress, magic-byte & MIME validation, search and status filtering (`UPLOADED`, `PROCESSING`, `COMPLETED`, `FAILED`), version history timeline, atomic version replacement, and cascading deletion.
- **Custom RAG Ingestion Pipeline**: Page-preserving PDF parsing (`pdfjs-dist`) with spatial X/Y table reconstruction to Markdown, DOCX table/heading extraction (`mammoth` + `cheerio`), overlapping section-aware chunking, and batched OpenAI embeddings.
- **Grounded AI Chat & Split Citation Viewer**: Follow-up query contextualization, document scope filtering, clickable `[1]` citation pills and source cards, and a slide-out Document/Page Viewer showing both highlighted extracted pages and native PDF viewing.
- **Conversation History & Dashboard**: Rename/delete/search conversations, dashboard analytics, recent documents/conversations, and responsive Linear/Notion-inspired UI.

---

## 3. Technology Stack

- **Frontend**: Next.js 16 (App Router, Turbopack), TypeScript (strict), Tailwind CSS v4, Radix UI / shadcn-style primitives, React Hook Form, Zod, TanStack Query, Lucide Icons, `react-markdown` + `remark-gfm`, Sonner.
- **Backend**: Node.js, Express 5, TypeScript (strict), MongoDB Atlas + Mongoose, `jsonwebtoken`, `bcryptjs`, `helmet`, `express-rate-limit`, `cookie-parser`, `multer`, Zod v4.
- **AI & Parsing**: Groq API (`openai/gpt-oss-120b`, OpenAI-compatible SDK) + free local HuggingFace `@huggingface/transformers` embeddings (`Xenova/all-MiniLM-L6-v2`, 384-dim) with optional OpenAI API support, MongoDB Atlas Vector Search (`$vectorSearch`), `pdfjs-dist`, `mammoth`, `cheerio`.
- **Email & Storage**: Nodemailer (Gmail SMTP) transactional email; `StorageProvider` abstraction (`LocalStorageProvider` for dev, `CloudObjectStorageProvider` blueprint for S3/R2).
- **Testing**: Vitest, Supertest, `mongodb-memory-server`.

---

## 4. Application Architecture

```text
frontend/ (Next.js 16 App Router)
  src/app/
    page.tsx                 # Public landing page
    login/, signup/, forgot-password/, reset-password/
    (app)/                   # Authenticated workspace shell
      dashboard/             # Stats, recent docs & chats, quick upload
      documents/             # Drag-drop upload, list, search/filter, replace/delete
      documents/[id]/        # Page inspector, PDF embed, version timeline
      chat/ & chat/[id]/     # 3-pane RAG chat + split citation viewer
      history/               # Search, rename, delete conversations
      settings/              # Profile + change password
  src/features/              # Auth schemas, DocumentDropzone, ChatWorkspace, DocumentViewerPanel
  src/lib/api.ts             # Cookie + X-CSRF-Token fetch client & XHR upload progress
  src/proxy.ts               # Next.js 16 route protection

backend/ (Express 5 + TypeScript)
  src/
    config/                  # Zod env validation, MongoDB connection & transaction helper
    middleware/              # auth (JWT cookie/Bearer), csrf, rateLimit, validate, errorHandler
    modules/
      auth/                  # Register, login, logout, me, forgot/reset/change password, verify-email
      users/                 # User Mongoose schema
      documents/             # Upload, replace, list, details, pages, file stream, delete
      documentVersions/      # DocumentVersion Mongoose schema
      conversations/         # CRUD + ownership verification
      messages/              # Message + Citation Mongoose schema
      chat/                  # RAG chat orchestration
      dashboard/             # Aggregated user stats
    services/
      fileStorage/           # StorageProvider interface + LocalStorageProvider
      documentParser/        # PDF spatial table/page parser, DOCX & TXT parser
      documentChunking/      # Overlapping section/table-aware chunker
      embeddings/            # OpenAI batched embeddings provider
      vectorSearch/          # Atlas $vectorSearch with userId/isActiveVersion pre-filter
      ai/                    # Prompt-injection-hardened grounded RAG generator
      email/                 # Nodemailer SMTP email service
```

---

## 5. RAG Workflow

1. **Ingestion**:
   - File validated by extension, MIME type, size (`MAX_FILE_SIZE`), and magic bytes (`%PDF-`, `PK\x03\x04` for DOCX, UTF-8 text check for TXT).
   - File saved via `StorageProvider`.
   - `DocumentParserService` extracts text per page and reconstructs aligned columns into Markdown tables.
   - `DocumentChunkingService` splits content into overlapping chunks (`RAG_CHUNK_SIZE=1200`, `RAG_CHUNK_OVERLAP=200`) while keeping table headers intact and preserving `pageNumber`, `chunkIndex`, and `sectionTitle`.
   - `EmbeddingsService` batches chunks locally with `@huggingface/transformers` (`Xenova/all-MiniLM-L6-v2`, 384-dim) — or OpenAI if configured — and persists `DocumentChunk` records with `userId`, `documentId`, `documentVersionId`, and `isActiveVersion`.
2. **Retrieval & Grounded Generation**:
   - Follow-up questions are contextualized into standalone search queries using recent turns (without trusting old messages over current document evidence).
   - Query vector is searched via MongoDB Atlas `$vectorSearch` with mandatory pre-filters `{ userId, isActiveVersion: true }` (and optional owned `documentId` list).
   - Results below `RAG_MIN_SCORE` (`0.62` default) are discarded.
   - If no chunks qualify, ViralLens returns `"I couldn't find sufficient information in your uploaded documents to answer this question."` with `citations: []`.
   - Otherwise, sanitized excerpts are wrapped in `<document_context>` tags, answered by Groq (`openai/gpt-oss-120b`, or OpenAI if `AI_PROVIDER=openai`) at low temperature (`0.1`), and mapped to structured inline citations `[1]`, `[2]`.

---

## 6. Database Design

| Collection | Key Fields | Indexes |
| --- | --- | --- |
| `users` | `name`, `email`, `passwordHash`, `isEmailVerified` | `{ email: 1 }` (unique) |
| `passwordresettokens` | `userId`, `tokenHash`, `expiresAt`, `usedAt` | `{ tokenHash: 1 }` (unique), `{ expiresAt: 1 }` (TTL 0s), `{ userId: 1, usedAt: 1 }` |
| `documents` | `userId`, `originalFilename`, `storageKey`, `activeVersionId`, `activeVersionNumber`, `processingStatus` | `{ userId: 1, createdAt: -1 }`, `{ userId: 1, processingStatus: 1 }` |
| `documentversions` | `documentId`, `userId`, `versionNumber`, `isActive`, `processingStatus`, `storageKey` | `{ documentId: 1, versionNumber: -1 }` (unique), `{ userId: 1, documentId: 1, isActive: 1 }` |
| `documentchunks` | `userId`, `documentId`, `documentVersionId`, `isActiveVersion`, `chunkIndex`, `pageNumber`, `content`, `embedding`, `metadata` | `{ userId: 1, isActiveVersion: 1, documentId: 1 }`, `{ documentVersionId: 1, chunkIndex: 1 }`, Atlas Vector Index `vector_index` |
| `conversations` | `userId`, `title`, `documentIds`, `lastMessageAt` | `{ userId: 1, lastMessageAt: -1 }` |
| `messages` | `conversationId`, `userId`, `role`, `content`, `citations`, `insufficientEvidence` | `{ conversationId: 1, createdAt: 1 }`, `{ userId: 1, conversationId: 1 }` |

---

## 7. Authentication Workflow

- Passwords require >= 8 chars with upper/lowercase, digit, and symbol; hashed with `bcryptjs` (12 salt rounds).
- Login/Registration issues an `httpOnly` JWT cookie (`virallens_token`) and a readable double-submit CSRF cookie (`virallens_csrf`). All mutating cookie-authenticated requests require matching `X-CSRF-Token` header and `Origin` check.
- **Forgot/Reset Password**:
  1. `POST /api/auth/forgot-password` always returns a generic `200` message (never revealing whether an email exists).
  2. If the user exists, prior unused reset tokens are invalidated, a 32-byte crypto token is generated, its SHA-256 digest is saved with a 15-minute expiry, and the raw link is emailed via SMTP.
  3. `POST /api/auth/reset-password` hashes the submitted token, verifies non-expired & `usedAt === null`, updates `passwordHash`, and invalidates the token.

---

## 8. Document Processing & Versioning Workflow

- Initial upload creates `Document` + `DocumentVersion` v1 (`UPLOADED` -> `PROCESSING`). Once chunks and embeddings succeed, v1 is atomically activated (`COMPLETED`).
- **Replacement (`POST /api/documents/:id/replace`)**:
  - Creates `v(N+1)` with `isActive: false` while leaving the existing active version completely undisturbed.
  - Parses, chunks, and embeds the new file.
  - If new processing fails, partial chunks are deleted, `v(N+1)` is marked `FAILED`, and **the previous version stays live**.
  - On success, a MongoDB transaction (with non-replica-set fallback) activates `v(N+1)` chunks, updates `Document.activeVersionId`, deactivates old version metadata, deletes obsolete chunks/embeddings, and removes superseded files from storage.

---

## 9. MongoDB Atlas Vector Search Configuration

Storing an `embedding` array in MongoDB does **not** make it vector-searchable until you create a Vector Search index in MongoDB Atlas!

1. Open your MongoDB Atlas cluster -> **Atlas Search & Vector Search** -> **Create Search Index** -> **JSON Editor**.
2. Select database (e.g., `virallens`) and collection **`documentchunks`**.
3. Set Index Name to **`vector_index`** (matching `ATLAS_VECTOR_INDEX_NAME` in `.env`).
4. Paste the contents of [backend/atlas-vector-index.json](backend/atlas-vector-index.json):

```json
{
  "fields": [
    {
      "type": "vector",
      "path": "embedding",
      "numDimensions": 384,
      "similarity": "cosine"
    },
    {
      "type": "filter",
      "path": "userId"
    },
    {
      "type": "filter",
      "path": "isActiveVersion"
    },
    {
      "type": "filter",
      "path": "documentId"
    },
    {
      "type": "filter",
      "path": "documentVersionId"
    }
  ]
}
```

> **Note**: `384` dimensions matches the free default `Xenova/all-MiniLM-L6-v2` local embeddings model. If you switch to OpenAI `text-embedding-3-small`, set `numDimensions` to `1536`.

---

## 10. Environment Setup

Copy the example files and fill in your real credentials:

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env.local
```

Required backend variables:
- `MONGO_URI`: MongoDB Atlas connection string.
- `JWT_SECRET`: Strong random string (>= 32 chars).
- `AI_PROVIDER=groq`, `GROQ_API_KEY`, `GROQ_CHAT_MODEL=openai/gpt-oss-120b`: Free-tier Groq LLM API key and model.
- `EMBEDDING_PROVIDER=local`, `LOCAL_EMBEDDING_MODEL=Xenova/all-MiniLM-L6-v2`: Free local neural embeddings (zero API key required).
- `OPENAI_API_KEY` (optional): Only needed if switching `AI_PROVIDER=openai` or `EMBEDDING_PROVIDER=openai`.
- `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_USER`, `EMAIL_PASS`, `EMAIL_FROM`: SMTP credentials (e.g., Gmail SMTP with an App Password) for password reset and verification emails.
- `FRONTEND_URL`: `http://localhost:3000` in development.
- `VECTOR_SEARCH_MODE`: `atlas` for MongoDB Atlas (or `local` for local non-Atlas MongoDB testing).

Required frontend variable:
- `NEXT_PUBLIC_API_URL`: `http://localhost:5000/api` in development.

---

## 11 & 12. Local Development & Running Frontend / Backend

```bash
# Terminal 1: Backend (port 5000)
cd backend
npm install
npm run dev

# Terminal 2: Frontend (port 3000)
cd frontend
npm install
npm run dev
```

Open `http://localhost:3000` in your browser.

Production builds:
```bash
cd backend && npm run build && npm start
cd frontend && npm run build && npm start
```

---

## 13. Running Tests

```bash
# Backend automated unit & integration tests (Vitest + Supertest + mongodb-memory-server)
cd backend
npm test
npm run typecheck

# Frontend lint, typecheck & production build
cd frontend
npx tsc --noEmit
npm run lint
npm run build
```

---

## 14. Important Technical Decisions

1. **Denormalized `userId` and `isActiveVersion` on `DocumentChunk`**: Atlas `$vectorSearch` pre-filters cannot join across collections via `$lookup`. Storing `userId` and `isActiveVersion` directly on every chunk guarantees tenant isolation and version exclusion *inside* the vector search stage itself.
2. **Coordinate-based PDF Table Extraction via `pdfjs-dist`**: Instead of flat text extraction (which scrambles columns), ViralLens groups text items by Y-baseline and X-column alignment to reconstruct Markdown tables before chunking.
3. **HTTP-only JWT Cookies + Double-Submit CSRF**: Prevents XSS token theft while protecting state-changing endpoints against CSRF attacks.
4. **Synchronous vs. Queued Processing**: Document ingestion runs within the upload/replace request lifecycle for straightforward local evaluation without requiring Redis/BullMQ infrastructure, while keeping status transitions (`UPLOADED -> PROCESSING -> COMPLETED/FAILED`) explicit.

---

## 15. Trade-offs

- **Local `StorageProvider` default**: Simplifies local evaluation with zero S3 bucket setup, while requiring a shared object store (`S3`/`R2`) when horizontally scaling multiple backend instances.
- **No OCR for scanned PDFs**: Text-based PDFs parse quickly and reliably; scanned image-only PDFs return a clear validation error rather than silently indexing empty pages.
- **Synchronous ingestion**: Great for single-node/evaluation simplicity; very large documents (100+ pages) would benefit from moving `ingestVersion` into a background job worker in high-scale production.

---

## 16. Features Intentionally Not Implemented

- Multi-user shared workspaces / RBAC team permissions (strict single-owner isolation prioritized).
- OCR / Vision-based PDF page rasterization for scanned images.
- Streaming SSE token responses (standard request/response chosen so citation verification and message persistence remain atomic).
- Billing / Stripe subscriptions.

---

## 17. Biggest Product & Technical Risks

1. **Unconfigured Atlas Vector Index**: Queries in `VECTOR_SEARCH_MODE=atlas` will fail if `vector_index` is not created on `documentchunks` with the required `filter` fields (`userId`, `isActiveVersion`, `documentId`).
2. **Prompt Injection in Untrusted PDFs**: Mitigated via XML tag escaping and strict system instructions, though adversarial phrasing must continuously be tested as LLMs evolve.
3. **Chunk Boundary / Table Splitting**: Oversized multi-page tables or dense legal clauses can lose surrounding context if `RAG_CHUNK_SIZE` is set too small.
4. **Cross-Domain Cookies in Production**: If frontend and backend are deployed on different top-level domains (e.g., `vercel.app` vs `onrender.com`), browsers may block third-party cookies unless hosted under a shared parent domain or proxied via Next.js rewrites.

---

## 18. Deployment Instructions

1. **MongoDB Atlas**: Provision a cluster, configure network access, and create the `vector_index` using `backend/atlas-vector-index.json`.
2. **Backend (Render / Railway / Fly.io / AWS)**:
   - Build command: `npm install && npm run build`
   - Start command: `npm start`
   - Configure all environment variables from `backend/.env.example`, setting `NODE_ENV=production`, `STORAGE_PROVIDER=s3` (recommended for stateless hosts), `VECTOR_SEARCH_MODE=atlas`, and `FRONTEND_URL=https://your-frontend-domain`.
3. **Frontend (Vercel)**:
   - Root directory: `frontend`
   - Set `NEXT_PUBLIC_API_URL=https://your-backend-domain/api`
   - For optimal cookie reliability in production, serve frontend and backend under the same site (e.g., `app.yourdomain.com` and `api.yourdomain.com` with `COOKIE_DOMAIN=.yourdomain.com`).
