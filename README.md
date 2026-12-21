# Project Change Desk

AI-powered document change intelligence and approval platform for real-estate development companies.

> **Current milestone:** Phase 6 complete — Production readiness & security hardening: rate limiting on login/AI/uploads/API, constant-time CSRF verification, hardened Helmet headers & trust proxy support, liveness/readiness health endpoints, S3-compatible persistent object storage adapter (`STORAGE_DRIVER=s3`), Render Blueprint (`render.yaml`), Vercel SPA config (`apps/web/vercel.json`), Docker production image (`apps/api/Dockerfile`), and automated security tests.

## Architecture Overview

```
futesevices_project/
├── package.json              # npm workspaces root
├── .env.example              # Safe environment variable template (no real secrets)
├── apps/
│   ├── web/                  # React 18 + Vite 6 + TypeScript + Tailwind CSS v4 SPA
│   └── api/                  # Express 5 + TypeScript + PostgreSQL + Prisma 6 API
│       ├── prisma/
│       │   ├── schema.prisma # 12 relational models with composite tenant FKs
│       │   ├── migrations/   # Committed SQL migrations
│       │   └── seed.ts       # Idempotent dev-only seed (refuses production)
│       ├── src/
│       │   ├── ai/           # Groq client, comparison prompt, Zod schema & provider
│       │   ├── config/       # Zod env validation & Prisma singleton
│       │   ├── controllers/  # HTTP layer (auth, workspace, documents, comparison)
│       │   ├── middleware/   # Request ID/logger, auth/CSRF/RBAC, upload, validation, errors
│       │   ├── routes/       # Express REST router
│       │   ├── schemas/      # Zod request schemas
│       │   ├── services/     # Tenant-scoped business & Prisma data services
│       │   ├── storage/      # Provider-agnostic DocumentStorage + LocalFileStorage
│       │   ├── types/        # Express Request augmentation
│       │   └── utils/        # Errors, JWT, logger, fileExtractor, DTO mappers
│       └── tests/            # Vitest + Supertest integration & security tests
```

## Prerequisites & Runtime Note

- **Node.js:** `>=20.0.0` (Node.js 24 LTS recommended for production). Developed and verified on the system's installed `v25.2.0` using pure-JS `bcryptjs` (zero native C++ addon risk) and Prisma `6.19.3`.
- **PostgreSQL:** `16+` running locally on `127.0.0.1:5432`.
- **npm cache note:** If your environment has global `~/.npm/_cacache` permission issues, pass `--cache /tmp/pcd-npm-cache`.

## Environment Configuration

Copy `.env.example` to `apps/api/.env` and replace all placeholder values:

```bash
cp .env.example apps/api/.env
```

Required variables:
- `DATABASE_URL` — PostgreSQL connection string for development.
- `TEST_DATABASE_URL` — Separate PostgreSQL database for automated tests.
- `JWT_SECRET` — Strong random string (minimum 32 characters).
- `SEED_DEFAULT_PASSWORD` — Development-only password used exclusively by `db:seed` (min 8 characters).
- `CORS_ORIGIN` — Comma-separated allowed frontend origins.

Never commit `.env` files, real secrets, or production passwords.

## Database Setup, Migrations & Seeding

1. Create local databases:
   ```bash
   createdb -h 127.0.0.1 -p 5432 project_change_desk
   createdb -h 127.0.0.1 -p 5432 project_change_desk_test
   ```
2. Run Prisma migrations and generate client:
   ```bash
   npx --workspace=apps/api prisma migrate dev
   npx --workspace=apps/api prisma generate
   ```
3. Seed fictional development organisations (`Organisation Alpha` — Cedar Heights v1/v2; `Organisation Beta` — Maple Court v1):
   ```bash
   npm run db:seed
   ```
   The seed script is idempotent and **refuses to execute when `NODE_ENV=production`**.

## Running Locally

Start the backend API and frontend dev server in separate terminals:

```bash
# Terminal 1 — Backend API (http://127.0.0.1:4000)
npm run dev:api

# Terminal 2 — Frontend SPA (http://127.0.0.1:5173, proxies /api -> :4000)
npm run dev:web
```

### Seeded Development Accounts

Use any email below with the `SEED_DEFAULT_PASSWORD` configured in your local `apps/api/.env`. In local dev (`import.meta.env.DEV`), `http://127.0.0.1:5173/dev/accounts` provides a reference list (excluded from production builds).

| Organisation | Name | Email | Role |
|---|---|---|---|
| Organisation Alpha | Maya Nair | `alpha.designer@cedar.example` | Designer |
| Organisation Alpha | David Chen | `alpha.reviewer@cedar.example` | Reviewer |
| Organisation Alpha | Priya Sharma | `alpha.marketing@cedar.example` | Marketing |
| Organisation Alpha | Rohan Mehta | `alpha.sales@cedar.example` | Sales |
| Organisation Beta | Hannah Brooks | `beta.reviewer@maple.example` | Reviewer |

## Testing & Verification

```bash
npm run typecheck:all   # TypeScript checks for apps/api and apps/web
npm run build:all       # Compiles apps/api and builds apps/web production bundle
npm run test:api        # Runs Vitest + Supertest suite against TEST_DATABASE_URL
```

## API Endpoint Summary

| Method & Path | Auth / Role | Purpose |
|---|---|---|
| `GET /api/health` | Public | Server & database connectivity check |
| `POST /api/auth/login` | Public | Verifies bcrypt credentials; issues HTTP-only JWT cookie + CSRF cookie |
| `GET /api/auth/me` | Authenticated | Returns server-verified user, active membership & organisation |
| `POST /api/auth/logout` | Authenticated + CSRF | Increments `tokenVersion` (server-side revocation) and clears cookies |
| `GET /api/organisation/me` | Authenticated | Active organisation details and member list |
| `GET /api/workspace/overview` | Authenticated | Org-scoped projects, documents, versions, role-filtered changes, notifications & audit logs |
| `GET /api/projects` | Authenticated | Lists projects in caller's organisation |
| `GET /api/projects/:projectId` | Authenticated | Fetches single project (404 if outside caller's org) |
| `POST /api/projects/:projectId/documents` | **Designer only** + CSRF | Uploads `.txt` or text-based `.pdf` to create Document + immutable `v1.0` |
| `GET /api/projects/:projectId/documents` | Authenticated | Lists documents for project in caller's org |
| `GET /api/documents/:documentId` | Authenticated | Fetches single document (404 if outside caller's org) |
| `GET /api/documents/:documentId/versions` | Authenticated | Lists versions and clauses for document in caller's org |
| `POST /api/documents/:documentId/versions` | **Designer only** + CSRF | Appends immutable next version (`v2.0`, `v3.0`, …) with row lock safety |
| `GET /api/documents/:documentId/versions/:versionId` | Authenticated | Fetches metadata & extracted text for a single version (no storage key exposed) |
| `GET /api/documents/:documentId/versions/:versionId/download` | Authenticated | Streams original immutable file with `nosniff` and `attachment` headers |
| `POST /api/documents/:documentId/versions/:versionId/compare` | **Designer only** + CSRF | Compares version against immediately preceding version via Groq; saves pending changes |
| `POST /api/documents/:documentId/versions/:versionId/retry-comparison` | **Designer only** + CSRF | Retries a `failed` comparison without re-uploading or duplicating records |
| `GET /api/documents/:documentId/versions/:versionId/comparison` | Authenticated | Returns comparison status, error message (if failed), timestamps & role-scoped counts |
| `GET /api/documents/:documentId/versions/:versionId/changes` | Authenticated | Returns detected changes & impacts (Marketing/Sales see approved items only) |
| `PATCH /api/notifications/:notificationId/read` | Authenticated + CSRF | Marks role-scoped notification as read |
| `POST /api/notifications/read-all` | Authenticated + CSRF | Marks all caller role notifications as read |
| `GET /api/changes` | Authenticated | Lists changes with optional `status`, `projectId`, `department`, `category`, `search` filters (Marketing/Sales locked to approved department impacts) |
| `GET /api/changes/:changeId` | Authenticated | Fetches change detail & decisions (404 for cross-tenant or hidden pending/rejected changes) |
| `GET /api/review-desk/history` | **Reviewer / Designer** | Returns permanent review decision history for the caller's organisation (403 for Marketing/Sales) |
| `POST /api/changes/:changeId/decision` | **Reviewer only** + CSRF | Atomically approves (optional comment) or rejects (required reason ≥3 chars) a pending change inside a transaction with audit log & notifications |

## Authentication, Tenant Isolation & RBAC Strategy

- **Authentication:** Short-lived (`1h`) HS256 JWT stored exclusively in an `HttpOnly`, `SameSite=Lax` (`Secure` in production) cookie (`pcd_session`). Never stored in `localStorage`. Logout increments `User.tokenVersion` in PostgreSQL, invalidating previously issued tokens server-side.
- **CSRF protection:** Double-submit cookie pattern (`pcd_csrf` cookie matched against `X-CSRF-Token` header) enforced on all authenticated mutating requests.
- **Password hashing:** `bcryptjs` (cost factor 12) with constant-time dummy comparison on unknown emails and generic 401 messages to prevent account enumeration.
- **Two-layer Multi-Tenant Isolation:**
  1. **Application layer:** `authenticate` loads the active `Membership` from PostgreSQL and attaches verified `organisationId` to `req.auth`. All service queries filter strictly on `organisationId: req.auth.organisationId`, ignoring any client-supplied org ID and returning safe `404` for cross-tenant IDs.
  2. **Database layer:** Tenant-owned models define `@@unique([id, organisationId])` and child models link via composite foreign keys `[parentId, organisationId]`. PostgreSQL rejects cross-organisation relationships at the constraint level.

## Document Upload, Storage & Versioning (Phase 3)

- **Supported formats:** UTF-8 `.txt` and text-based `.pdf` files only.
- **Max upload size:** Configurable via `MAX_UPLOAD_SIZE_MB` (default `10` MB; enforced by both Multer and validation).
- **Content validation & extraction (`apps/api/src/utils/fileExtractor.ts`):**
  - Browser MIME types are never trusted. `.txt` files are screened against binary signatures (PDF, PNG, JPEG, GIF, ZIP/DOCX, EXE, ELF) and null bytes, then decoded with strict fatal UTF-8.
  - `.pdf` files must contain the `%PDF-` magic signature and are parsed via `unpdf`. Corrupted PDFs return `400`; scanned/image-only PDFs with no extractable text return `422 PDF_NO_EXTRACTABLE_TEXT`.
  - Original filenames are sanitized to prevent path traversal and unsafe header characters.
  - Exact raw-byte `SHA-256` checksums are recorded per version.
- **Storage abstraction (`apps/api/src/storage/`):**
  - `DocumentStorage` interface isolates storage from controllers and services so object storage (S3/R2/GCS) can be added later without changing document logic.
  - Development uses `LocalFileStorage` rooted at `LOCAL_UPLOAD_DIR` (default `apps/api/storage/uploads`, gitignored and outside `apps/web`).
  - Keys use random UUIDs namespaced by `<organisationId>/<projectId>/<uuid>.<ext>` and are written with exclusive creation (`wx`, mode `0600`) so previous versions can never be overwritten. Physical paths and storage keys are never returned to clients.
  - If a database transaction fails after storing bytes, the newly stored file is deleted to maintain consistency.
- **Concurrency-safe versioning:** Appending a revision locks the parent `Document` row (`SELECT ... FOR UPDATE`) inside a Prisma transaction before assigning `v2.0`, `v3.0`, etc., backed by unique constraints on `(documentId, versionIndex)` and `(documentId, versionNumber)`.

### Role Permission Matrix

| Capability | Designer | Reviewer | Marketing | Sales |
|---|---|---|---|---|
| Read org projects, documents & versions | Yes | Yes | Yes | Yes |
| Upload documents / new revisions | Yes | No (403) | No (403) | No (403) |
| Download original stored versions (own org) | Yes | Yes | Yes | Yes |
| View pending changes | Yes | Yes | No | No |
| Approve / reject changes | No (403) | Yes | No (403) | No (403) |
| View approved Marketing changes | Yes | Yes | Yes | No |
| View approved Sales changes | Yes | Yes | No | Yes |
| Receive role-scoped notifications | Yes | Yes | Yes | Yes |

## AI Document Comparison (Phase 4 — Groq)

- **Backend-only Groq integration (`apps/api/src/ai/`):**
  - `groq.client.ts`: Official `groq-sdk` initialised solely on the backend from `GROQ_API_KEY` with configurable `GROQ_TIMEOUT_MS` (default `30000`). Missing keys return `503 AI_NOT_CONFIGURED` cleanly without crashing the server.
  - `comparison.prompt.ts`: Wraps extracted document text inside explicit data delimiters and instructs the model to treat documents strictly as untrusted data (prompt-injection resistance). Never sends storage keys or filesystem paths.
  - `comparison.schema.ts`: Strict Zod schema validating `changeType` (`added`, `removed`, `modified`, `unchanged`), `category`, `section`, `oldValue`, `newValue`, `oldEvidence`, `newEvidence`, `description`, `confidence` (`0..1`), `uncertainty`, `impactType` (`direct`/`inferred`), and supported departments (`Design`, `Marketing`, `Sales`, `Commercial`).
  - `comparison.provider.ts`: Uses Groq Chat Completions JSON object mode (`response_format: { type: "json_object" }`, `temperature: 0`, `signal`), retries up to `GROQ_MAX_RETRIES` times on malformed JSON or schema mismatches, deduplicates identical entries, and never logs API keys or document text.
- **Comparison workflow (`apps/api/src/services/comparison.service.ts`):**
  - Baseline `v1.0` cannot be compared (`400`).
  - `v2.0` compares against `v1.0`; `v3.0` compares against `v2.0` (always the immediately preceding version).
  - Status lifecycle on `DocumentVersion`: `awaiting_comparison` → `processing` → `compared` (or `failed`).
  - Duplicate comparisons return `409 Conflict`. Failed comparisons preserve the uploaded file and previous version intact and can be retried via `POST .../retry-comparison` with zero duplicate records.
  - All detected changes are saved with `status: "pending"` (or `"unchanged"`) — **never automatically approved**. Marketing and Sales never see pending AI detections.

### Required Environment Variables for Live Groq

```env
GROQ_API_KEY=your-groq-api-key
GROQ_MODEL=openai/gpt-oss-120b
GROQ_TIMEOUT_MS=30000
GROQ_MAX_RETRIES=1
```

### Manual Live Groq Integration Test

Automated tests (`npm run test:api`) mock Groq so zero API credits are consumed. To verify a real Groq comparison:

1. Set a valid `GROQ_API_KEY` and `GROQ_MODEL` (default `openai/gpt-oss-120b`) in `apps/api/.env`.
2. Restart the API server (`npm run dev:api`).
3. Sign in on `http://127.0.0.1:5173/login` as the Alpha Designer (`alpha.designer@cedar.example`).
4. Open **Cedar Heights → Documents**, upload a new project document (`.txt` or text-based `.pdf`) as `v1.0`.
5. Click **New version** on that document and upload a revised version (`v2.0`) changing a facade material, area, or possession date.
6. Click **Compare with previous**. Verify the comparison completes, transitions to **Compared**, and lists grounded changes under **Change Timeline** as **Pending review**.
7. Verify an Alpha Marketing account does **not** see those pending detections.

## Review Desk & Approval Workflow (Phase 5)

- **Approval / Rejection Lifecycle:**
  - `pending` → `approved` (optional reviewer comment) or `rejected` (required reason ≥ 3 characters).
  - Enforced atomically via conditional `updateMany` inside a PostgreSQL `$transaction` so concurrent or duplicate/conflicting decisions return `409 Conflict`.
  - Every decision creates a permanent `ReviewDecision` record and `AuditLog` entry (decisions and rejected changes are never deleted).
- **Notifications (in-app only):**
  - Comparison completed with pending changes → notifies `reviewer`.
  - Change **approved** → notifies `designer` plus **only** impacted `marketing` / `sales` roles.
  - Change **rejected** → notifies `designer` **only** (never `marketing` or `sales`).
- **Department Visibility Rules (enforced server-side):**
  - `Designer` & `Reviewer`: view org projects, documents, versions, pending/approved/rejected changes, and Review History.
  - `Marketing`: views **only** `approved` changes affecting `Marketing` across `/api/changes`, `/api/changes/:changeId`, `/api/workspace/overview`, and notifications; blocked from `/api/review-desk/history` (`403`) and `POST .../decision` (`403`).
  - `Sales`: views **only** `approved` changes affecting `Sales`; blocked from pending/rejected changes and review history.
- **Database migration:** Added `change_rejected` value to the `NotificationType` enum (`20261221081507_add_change_rejected_notification`), applied to both `project_change_desk` and `project_change_desk_test`.

## Known Limitations

- **Cloud credentials not provisioned locally:** Production deployment manifests (`render.yaml`, `apps/web/vercel.json`, `apps/api/Dockerfile`) and the S3-compatible storage adapter (`STORAGE_DRIVER=s3`) are implemented and verified by automated unit/security tests, but live cloud deployment (Render, Vercel, managed PostgreSQL, S3/R2) requires your provider accounts and secrets.
- **OCR:** Scanned image-only PDFs without embedded text are rejected rather than OCR-processed.

## Production Deployment Guide (Phase 6)

### 1. Security Hardening Summary
- **HTTP-only JWT sessions + double-submit CSRF:** `COOKIE_SECURE=true` is enforced automatically when `NODE_ENV=production`. Set `COOKIE_SAME_SITE=none` when the frontend and API are deployed on different HTTPS domains (e.g. Vercel + Render); keep `lax` for same-site proxy setups. CSRF checks use `crypto.timingSafeEqual`.
- **Rate limiting (`express-rate-limit`):**
  - `POST /api/auth/login` — counts failed attempts only (`AUTH_RATE_LIMIT_MAX`, default `10` / 15 min) for brute-force protection.
  - `POST .../compare` & `.../retry-comparison` — `AI_RATE_LIMIT_MAX` (default `20` / 15 min).
  - `POST .../documents` & `.../versions` — `UPLOAD_RATE_LIMIT_MAX` (default `30` / 15 min).
  - General `/api/*` — `API_RATE_LIMIT_MAX` (default `300` / 15 min; exempts `/api/health` and `/api/health/live`).
- **Headers & proxy support:** Helmet (`nosniff`, `DENY` framing, `no-referrer`, `same-site` CORP, HSTS in production), `x-powered-by` disabled, configurable `TRUST_PROXY`, strict `CORS_ORIGIN` allowlist, and JSON body limits (`BODY_LIMIT=1mb`).
- **Placeholder protection:** Server refuses to start in production if `JWT_SECRET` still starts with `replace-with-`, if `COOKIE_SAME_SITE=none` without HTTPS (`COOKIE_SECURE=true`), or if `STORAGE_DRIVER=s3` is missing bucket/credentials.

### 2. Managed PostgreSQL & Migrations
- Provision a managed PostgreSQL 16+ database (Render Postgres, Neon, Supabase, or RDS).
- Append `?schema=public&sslmode=require` to the production `DATABASE_URL` when SSL/TLS is required by the host.
- Apply committed migrations safely using:
  ```bash
  npm run db:deploy
  ```
- **Never** run `prisma migrate reset` or `prisma db push --force-reset` against production. The dev seed script (`npm run db:seed`) refuses to execute when `NODE_ENV=production`.

### 3. Persistent Document Storage (S3 / Cloudflare R2 / Backblaze B2)
- Local development uses `STORAGE_DRIVER=local` (stores files outside `apps/web` with `wx` exclusive creation and mode `0600`).
- Ephemeral cloud hosts must configure `STORAGE_DRIVER=s3` along with `S3_BUCKET`, `S3_REGION`, `S3_ENDPOINT` (for R2/B2/MinIO), `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, and `S3_KEY_PREFIX`.
- Objects are written privately with conditional `IfNoneMatch: "*"` (never overwriting historical versions) and streamed strictly through authenticated, tenant-scoped `GET /api/documents/:documentId/versions/:versionId/download`.

### 4. Deploy Backend (Render Blueprint or Docker)
- **Option A — Render:** Connect this repository and deploy via [render.yaml](render.yaml). Supply secret values (`CORS_ORIGIN`, `GROQ_API_KEY`, `S3_*`) in the Render dashboard.
- **Option B — Docker:** Build and run [apps/api/Dockerfile](apps/api/Dockerfile) (Node 24 LTS Alpine, non-root `node` user, runs `prisma migrate deploy && node dist/server.js`).
- **Health endpoints:**
  - `GET /api/health/live` — lightweight liveness probe (process uptime, no DB hit).
  - `GET /api/health` — readiness probe (verifies PostgreSQL `SELECT 1` and reports `storageDriver`).

### 5. Deploy Frontend (Vercel / Static Host)
- Set root directory to `apps/web`.
- Build command: `npm run build`, output directory: `dist`.
- Set `VITE_API_BASE_URL=https://<your-api-domain>/api` (never put backend secrets or `GROQ_API_KEY` in frontend env vars).
- [apps/web/vercel.json](apps/web/vercel.json) configures SPA fallback rewrites so refreshing nested routes (`/projects/:id`, `/review-desk`, etc.) returns `index.html` cleanly, plus security headers.

## Phased Roadmap

- [x] **Phase 0** — Workspace inspection & architecture plan
- [x] **Phase 1** — Project structure, editorial design system, app shell, login, role-aware navigation, Project Office & Project Dossier
- [x] **Phase 2** — Express API, PostgreSQL + Prisma schema & migrations, idempotent seed, HTTP-only JWT auth + CSRF, server-side tenant isolation, RBAC & automated tests
- [x] **Phase 3** — TXT & text-based PDF uploads, signature/text validation, SHA-256 checksums, immutable local storage abstraction, concurrent-safe versioning & download UI
- [x] **Phase 4** — Backend-only Groq (`groq-sdk`) comparison engine, JSON mode + Zod validation, direct vs inferred impacts, failure/retry recovery, duplicate prevention & frontend comparison UI
- [x] **Phase 5** — Functional Review Desk queue & filters, side-by-side comparison, approve/reject dialogs, atomic transactions, rejection notifications, Review History ledger & strict department visibility
- [x] **Phase 5.5** — Dark split-panel login redesign and selective integration of supplied UI components (`Frame`/`Table`, `CodeComparison`, `FileTree`, `Highlighter`, `AnimatedCircularProgressBar`, `AnimatedList`, restrained Recharts donut & dotted bar charts)
- [x] **Phase 5.6** — Interior UI refinement with dark charcoal sidebar (`#1D2422`), refined contrast & hierarchy across all workspace pages
- [x] **Phase 6** — Production readiness, rate limiting, constant-time CSRF, Helmet/trust-proxy hardening, S3-compatible storage adapter, Render/Vercel/Docker deployment configs, health probes & security tests
