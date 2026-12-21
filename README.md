# Project Change Desk

AI-powered document change intelligence and approval platform for real-estate development companies.

Project Change Desk gives Design, Review, Marketing, and Sales teams one controlled workspace to upload versioned project briefs, compare revisions with structured AI evidence, govern approvals, and distribute only verified changes to downstream departments.

---

## Problem Statement

Real-estate development projects undergo frequent specification changes—facade materials, clubhouse areas, opening schedules, and apartment mixes. When teams track revisions manually across PDFs, emails, and disconnected chats:

- Critical specification changes are missed before brochures and sales campaigns go live.
- Reviewers lack verifiable side-by-side evidence linking claims back to exact source documents.
- Marketing and Sales act on draft or unapproved updates instead of formally approved decisions.
- Organisations lose a reliable audit history of who changed what, who approved it, and why.

Project Change Desk replaces ad-hoc document review with an immutable, multi-tenant change-governance workflow.

---

## Key Features

- **Multi-Tenant Workspace Isolation** — Independent organisations share one codebase with strict tenant scoping enforced at the Express API layer and PostgreSQL composite foreign-key constraints.
- **Immutable Document Versioning** — Designers upload UTF-8 `.txt` or text-based `.pdf` briefs. Every revision creates a new version (`v1.0`, `v2.0`, `v3.0`, ...) with SHA-256 checksums, file validation, and row-level concurrency protection; prior versions are never overwritten.
- **Structured AI Document Comparison** — Backend-only Groq integration compares each new version against its immediately preceding version, returning Zod-validated JSON changes with verbatim quotes, direct vs. inferred departmental impacts, confidence scores, and explicit uncertainty notes.
- **Review Desk & Approval Workflow** — Reviewers inspect side-by-side old/new evidence, filter and search pending queues, and record permanent Approve (optional comment) or Reject (required reason) decisions inside atomic database transactions.
- **Department-Scoped Visibility & In-App Alerts** — Marketing and Sales see only Reviewer-approved changes affecting their department. Rejections alert Design only and never leak into downstream feeds.
- **Complete Audit & Review History** — Every upload, comparison, approval, rejection, and comment is persisted in immutable relational records.
- **Editorial Enterprise Workspace** — Dark charcoal navigation sidebar paired with a warm neutral canvas, document comparison view, repository file tree, upload progress ring, and role-tailored views.

---

## How It Works

1. **Upload Baseline** — A Designer uploads an initial project brief (`.txt` or text-based `.pdf`). The API validates file signatures, extracts text, computes a SHA-256 checksum, stores the original privately, and records `v1.0`.
2. **Upload Revision** — When specifications change, the Designer uploads a revised file to the same document. The API assigns the next immutable version number (`v2.0`) safely under a database lock.
3. **Run AI Comparison** — The Designer triggers comparison against the immediately previous version. The backend calls Groq with prompt-injection-resistant instructions, verifies the JSON against a Zod schema, checks evidence grounding, and stores detected changes in `pending` status.
4. **Govern in Review Desk** — A Reviewer inspects the highlighted diff, verbatim quotes, department impacts, and confidence/uncertainty indicators, then approves or rejects each change.
5. **Distribute Approved Changes** — Approved changes trigger in-app notifications and become visible to impacted Marketing and Sales teams with suggested actions. Rejected changes notify Design only with the reviewer's reason.

---

## User Roles and Permissions

| Capability | Designer | Reviewer | Marketing | Sales |
|---|---|---|---|---|
| View organisation projects & dossier overview | Yes | Yes | Yes | Yes |
| View documents & immutable version history | Yes | Yes | Yes | Yes |
| Download original document files | Yes | Yes | Yes | Yes |
| Upload new documents & revised versions | Yes | No | No | No |
| Trigger / retry AI version comparisons | Yes | No | No | No |
| Inspect pending & rejected changes | Yes | Yes | No | No |
| View Review History ledger | Yes | Yes | No | No |
| Approve or reject detected changes | No | Yes | No | No |
| View approved changes for own department | Yes | Yes | Marketing only | Sales only |
| Receive in-app notifications | Uploads & decisions | Review required | Approved Marketing impacts | Approved Sales impacts |

All role and organisation checks are enforced server-side on every API route and service query.

---

## Technology Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 18, Vite 6, TypeScript, Tailwind CSS v4, React Router 7, Radix UI primitives, React Hook Form, Zod, Lucide React, Recharts |
| **Backend** | Node.js (`>=20`, 24 LTS recommended), Express 5, TypeScript, Helmet, CORS, `express-rate-limit`, Multer, `unpdf`, `bcryptjs`, `jsonwebtoken` |
| **Database** | PostgreSQL 16+, Prisma ORM 6 |
| **AI Provider** | Groq via official `groq-sdk` (default model `openai/gpt-oss-120b`), backend-only |
| **Storage** | Pluggable `DocumentStorage` interface (`local` filesystem for development, `s3` adapter for AWS S3 / Cloudflare R2 / Backblaze B2 / MinIO via `@aws-sdk/client-s3`) |
| **Testing** | Vitest, Supertest against isolated PostgreSQL test database |
| **Deployment Configs** | Vercel (`apps/web/vercel.json`), Render (`render.yaml`), Docker (`apps/api/Dockerfile`) |

---

## System Architecture

```mermaid
flowchart LR
  subgraph Client["Frontend (apps/web — React + Vite)"]
    UI["Role-Aware Workspace SPA"]
    API_CLIENT["Typed API Client (Cookie + CSRF)"]
  end

  subgraph Server["Backend (apps/api — Express 5 + TypeScript)"]
    SEC["Helmet · CORS · Rate Limits · Auth/CSRF · RBAC"]
    SVC["Tenant-Scoped Services & Controllers"]
    AI["Groq Comparison Provider (Zod-Validated)"]
    STORE["DocumentStorage Abstraction"]
  end

  DB[("PostgreSQL 16 + Prisma ORM")]
  GROQ["Groq API (openai/gpt-oss-120b)"]
  OBJ[("Local Disk / S3-Compatible Bucket")]

  UI --> API_CLIENT
  API_CLIENT -->|"HTTPS / Cookie + X-CSRF-Token"| SEC
  SEC --> SVC
  SVC --> DB
  SVC --> AI
  AI --> GROQ
  SVC --> STORE
  STORE --> OBJ
```

---

## Database Architecture

PostgreSQL stores 12 normalized relational models managed via Prisma migrations in [apps/api/prisma/schema.prisma](apps/api/prisma/schema.prisma).

| Model | Purpose |
|---|---|
| `Organisation` | Tenant root entity (`id`, `name`, `slug`, `code`, `region`). |
| `User` | Authenticated account with bcrypt `passwordHash` and `tokenVersion` for server-side session revocation. |
| `Membership` | Maps users to organisations with explicit `role` and `department`. |
| `Project` | Organisation-scoped real-estate project dossier with summary specifications. |
| `Document` | Logical document record belonging to a project. |
| `DocumentVersion` | Immutable version metadata (`versionNumber`, `versionIndex`, `fileType`, `fileSizeBytes`, `checksumSha256`, `storageKey`, `fullText`, comparison status/error). |
| `DocumentClause` | Structured clause entries associated with a document version. |
| `DetectedChange` | AI-detected diff linking `fromVersion` and `toVersion`, values, verbatim quotes, confidence, uncertainty, and approval status. |
| `DepartmentImpact` | Per-department explanation, suggested action, and `isInferred` indicator linked to a change. |
| `ReviewDecision` | Permanent approval or rejection record capturing reviewer identity, comment, and timestamp. |
| `Notification` | In-app role- and user-scoped alert linked to project events (`revision_uploaded`, `review_required`, `change_approved`, `change_rejected`, `baseline_published`). |
| `AuditLog` | Chronological governance record of actor, action, resource, and detail. |

### Tenant Isolation at Database Level

Every organisation-owned table stores `organisationId` and exposes `@@unique([id, organisationId])`. Child records reference their parent via composite foreign keys `[parentId, organisationId]`, making it structurally impossible in PostgreSQL to link a document, change, decision, or notification from one organisation to another.

---

## AI-Powered Document Comparison

- **Server-side only:** Requests run exclusively in `apps/api/src/ai/` using `groq-sdk`. The API key is never exposed to the frontend bundle or API responses.
- **Prompt-injection resistance:** Document text is framed explicitly as untrusted data; embedded instructions inside uploaded briefs are ignored.
- **Structured JSON validation:** Responses are validated with Zod (`changeType`, `category`, `section`, `attribute`, `oldValue`, `newValue`, `oldEvidence`, `newEvidence`, `description`, `affectedDepartments`, `suggestedAction`, `confidence`, `uncertainty`, `impactType`, `impacts`). Invalid scores, unknown departments, or malformed payloads are rejected.
- **Evidence & deduplication:** Each detected change preserves verbatim quotes from both versions, distinguishes direct changes from inferred business impacts, and prevents duplicate change records.
- **Failure recovery:** Provider timeouts (`504`), rate limits (`429`), invalid credentials/config (`503`), and malformed responses (`502`) preserve uploaded files and previous versions cleanly and mark the version `failed` so Designers can retry safely without re-uploading.

---

## Authentication and Security

- **Sessions:** Login issues a short-lived HS256 JWT stored inside an `HttpOnly` cookie (`pcd_session`) with `SameSite` and `Secure` attributes. Production enforces `COOKIE_SECURE=true` automatically.
- **CSRF Protection:** State-changing authenticated routes validate a double-submit `pcd_csrf` token sent via `X-CSRF-Token`, verified with constant-time `crypto.timingSafeEqual`.
- **Logout Revocation:** `POST /api/auth/logout` increments `User.tokenVersion` in PostgreSQL, invalidating existing JWTs server-side immediately, and clears both cookies.
- **Account Enumeration Prevention:** Invalid email and wrong password return the same generic `401` error message.
- **Rate Limiting:** `express-rate-limit` protects login attempts (`skipSuccessfulRequests: true` for brute-force resistance), AI comparisons, document uploads, and general API endpoints (exempting health probes).
- **HTTP Hardening:** Helmet sets `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, `Cross-Origin-Resource-Policy: same-site`, and HSTS in production. `X-Powered-By` is disabled. Strict `CORS_ORIGIN` allowlisting and JSON body size limits (`BODY_LIMIT`) are enforced.
- **File Security:** Uploads check extensions, binary signatures, UTF-8 encoding, and extractable PDF text (scanned image-only PDFs without embedded text are rejected rather than silently accepted). Files are stored privately under random UUID tenant-scoped keys with `wx` / `IfNoneMatch: "*"` immutability and streamed with `Cache-Control: private, no-store` and `X-Content-Type-Options: nosniff`.
- **Log Redaction:** Structured JSON logs automatically redact credentials, cookies, tokens, database URLs, storage keys, API keys, and document text.

---

## API Documentation

All endpoints are prefixed with `/api`. Responses return `{ "data": ... }` on success and `{ "error": { "code", "message", "requestId", "details"? } }` on error.

### Health

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/health/live` | Public | Lightweight liveness probe returning `{ status, uptimeSeconds }`. |
| `GET` | `/api/health` | Public | Readiness probe verifying PostgreSQL connectivity (`SELECT 1`), `storageDriver`, and `uptimeSeconds`. Returns `503` if the database is unreachable. |

### Authentication

| Method | Path | Auth / Role | Request Body | Notes & Errors |
|---|---|---|---|---|
| `POST` | `/api/auth/login` | Public (rate-limited) | `{ email, password }` | Sets `pcd_session` + `pcd_csrf` cookies; returns `{ user, organisation, csrfToken }`. Errors: `400`, `401`, `429`. |
| `GET` | `/api/auth/me` | Authenticated | — | Returns server-verified `{ user, organisation, csrfToken }`. Errors: `401`. |
| `POST` | `/api/auth/logout` | Authenticated + CSRF | — | Increments `tokenVersion` and clears cookies; returns `{ loggedOut: true }`. Errors: `401`, `403`. |

### Organisation, Projects and Workspace

| Method | Path | Auth / Role | Params | Notes & Errors |
|---|---|---|---|---|
| `GET` | `/api/organisation/me` | Authenticated | — | Active organisation metadata and member list. |
| `GET` | `/api/workspace/overview` | Authenticated | — | Org-scoped projects, documents, versions, role-filtered changes, notifications, review decisions, and audit logs. |
| `GET` | `/api/projects` | Authenticated | — | Lists projects belonging to the caller's organisation. |
| `GET` | `/api/projects/:projectId` | Authenticated | `projectId` | Single project dossier (`404` if missing or outside caller's organisation). |

### Documents and Versions

| Method | Path | Auth / Role | Request | Notes & Errors |
|---|---|---|---|---|
| `GET` | `/api/projects/:projectId/documents` | Authenticated | `projectId` | Lists documents in the project. |
| `POST` | `/api/projects/:projectId/documents` | Designer + CSRF (upload limit) | `multipart/form-data`: `file` (`.txt`/`.pdf`), `title`, `category` (`PROJECT_BRIEF` \| `DESIGN_ADDENDUM` \| `LAUNCH_SPECIFICATION`), optional `note` | Creates document + immutable `v1.0` (`201`). Errors: `400`, `403`, `404`, `413`, `429`. |
| `GET` | `/api/documents/:documentId` | Authenticated | `documentId` | Document metadata (`404` cross-tenant). |
| `GET` | `/api/documents/:documentId/versions` | Authenticated | `documentId` | Lists immutable versions for the document. |
| `POST` | `/api/documents/:documentId/versions` | Designer + CSRF (upload limit) | `multipart/form-data`: `file`, optional `note` | Appends next immutable version (`201`) safely under row lock. Errors: `400`, `403`, `404`, `413`, `429`. |
| `GET` | `/api/documents/:documentId/versions/:versionId` | Authenticated | `documentId`, `versionId` | Detailed version metadata and extracted text (never exposes `storageKey`). |
| `GET` | `/api/documents/:documentId/versions/:versionId/download` | Authenticated | `documentId`, `versionId` | Streams original uploaded file as private attachment (`nosniff`, `private, no-store`). Errors: `401`, `404`. |

### AI Comparisons and Detected Changes

| Method | Path | Auth / Role | Query / Params | Notes & Errors |
|---|---|---|---|---|
| `POST` | `/api/documents/:documentId/versions/:versionId/compare` | Designer + CSRF (AI limit) | `documentId`, `versionId` | Compares version against immediately preceding version via Groq; saves `pending` changes. Errors: `400` (baseline `v1.0`), `403`, `404`, `409`, `429`, `502`, `503`, `504`. |
| `POST` | `/api/documents/:documentId/versions/:versionId/retry-comparison` | Designer + CSRF (AI limit) | `documentId`, `versionId` | Safely retries a `failed` comparison without duplicating records. |
| `GET` | `/api/documents/:documentId/versions/:versionId/comparison` | Authenticated | `documentId`, `versionId` | Returns comparison status, timestamps, and safe error state. |
| `GET` | `/api/documents/:documentId/versions/:versionId/changes` | Authenticated | `documentId`, `versionId` | Detected changes and impacts for the version (approved-only for Marketing/Sales). |
| `GET` | `/api/changes` | Authenticated | Optional query: `status`, `projectId`, `department`, `category`, `search` | Lists changes in caller's organisation; Marketing/Sales receive only `approved` changes affecting their department. |
| `GET` | `/api/changes/:changeId` | Authenticated | `changeId` | Full change detail, quotes, impacts, and latest decision (`404` if unauthorized/cross-tenant). |

### Review and Approval

| Method | Path | Auth / Role | Request Body | Notes & Errors |
|---|---|---|---|---|
| `POST` | `/api/changes/:changeId/decision` | Reviewer + CSRF | `{ decision: "approved" \| "rejected", comment? }` (`comment` required, min 3 chars when `rejected`) | Atomically transitions `pending` change inside a transaction, writes `ReviewDecision` + `AuditLog`, and creates role-scoped notifications. Errors: `400`, `403`, `404`, `409` (already decided). |
| `GET` | `/api/review-desk/history` | Reviewer, Designer | — | Permanent ledger of approval and rejection decisions (`403` for Marketing/Sales). |

### Notifications

| Method | Path | Auth / Role | Params | Notes & Errors |
|---|---|---|---|---|
| `PATCH` | `/api/notifications/:notificationId/read` | Authenticated + CSRF | `notificationId` | Marks a single accessible notification as read. |
| `POST` | `/api/notifications/read-all` | Authenticated + CSRF | — | Marks all accessible unread notifications as read. |

### Error Envelope Example

```json
{
  "error": {
    "code": "FORBIDDEN",
    "message": "You do not have permission to perform this action.",
    "requestId": "c8f3a1e2-..."
  }
}
```

---

## Project Structure

```text
futesevices_project/
├── package.json              # npm workspaces root scripts
├── .env.example              # Safe environment variable template
├── .dockerignore             # Docker build exclusions
├── render.yaml               # Render API + managed PostgreSQL blueprint
├── apps/
│   ├── web/                  # React 18 + Vite 6 + TypeScript frontend
│   │   ├── vercel.json       # Vercel SPA rewrite & security headers
│   │   ├── vite.config.ts    # Vite build & local /api proxy config
│   │   └── src/
│   │       ├── components/   # Layout shell, UI primitives & shared widgets
│   │       ├── context/      # AuthContext (session, workspace & role state)
│   │       ├── lib/          # Typed API client, navigation & formatting
│   │       ├── pages/        # Login, Office, Projects, Dossier, Review Desk, Documents, Settings
│   │       └── types/        # Frontend domain contracts
│   └── api/                  # Express 5 + TypeScript + Prisma backend
│       ├── Dockerfile        # Multi-stage Node 24 LTS production image
│       ├── prisma/
│       │   ├── schema.prisma # 12 relational models with composite tenant FKs
│       │   ├── migrations/   # Committed SQL migrations
│       │   └── seed.ts       # Idempotent dev-only seed (refuses production)
│       ├── src/
│       │   ├── ai/           # Groq client, prompt, Zod schema & provider
│       │   ├── config/       # Env validation & Prisma singleton
│       │   ├── controllers/  # HTTP request handlers
│       │   ├── middleware/   # Auth, CSRF, RBAC, rate limits, upload, validation, errors
│       │   ├── routes/       # Express REST router
│       │   ├── schemas/      # Zod request schemas
│       │   ├── services/     # Tenant-scoped business & database services
│       │   ├── storage/      # DocumentStorage interface + Local & S3 adapters
│       │   └── utils/        # Errors, JWT, logger, file extraction, DTO mappers
│       └── tests/            # Vitest + Supertest integration & security suites
```

---

## Prerequisites

- **Node.js:** `>=20.0.0` (Node.js 24 LTS recommended for production)
- **npm:** `>=10` (workspaces enabled)
- **PostgreSQL:** `16+`
- **Groq API Key:** Required only for running live AI document comparisons (automated tests mock Groq)

---

## Installation and Local Setup

1. Clone the repository and install dependencies from the workspace root:
   ```bash
   git clone https://github.com/Nitin-0017/futeservices.git
   cd futeservices
   npm install
   ```
2. Copy the environment template into `apps/api/.env` and replace placeholder values:
   ```bash
   cp .env.example apps/api/.env
   ```
3. Ensure `GROQ_API_KEY`, `JWT_SECRET` (32+ random characters), `DATABASE_URL`, `TEST_DATABASE_URL`, and `SEED_DEFAULT_PASSWORD` are configured in `apps/api/.env`. Never commit `.env` files.

---

## Environment Variables

### Backend (`apps/api/.env`)

| Variable | Default / Example | Description |
|---|---|---|
| `NODE_ENV` | `development` | `development`, `test`, or `production`. |
| `HOST` | `127.0.0.1` (`0.0.0.0` in prod) | Network interface to bind. |
| `PORT` | `4000` | HTTP server port. |
| `TRUST_PROXY` | `false` (`1` in prod) | Express reverse-proxy hop setting for accurate IPs behind hosts like Render. |
| `LOG_LEVEL` | `info` | `debug`, `info`, `warn`, or `error`. |
| `CORS_ORIGIN` | `http://127.0.0.1:5173,http://localhost:5173` | Comma-separated approved frontend origins. |
| `BODY_LIMIT` | `1mb` | Maximum JSON / form-urlencoded payload size. |
| `DATABASE_URL` | `postgresql://...` | Primary PostgreSQL connection string (append `&sslmode=require` for TLS hosts). |
| `TEST_DATABASE_URL` | `postgresql://...` | Dedicated PostgreSQL database for `npm run test:api`. |
| `JWT_SECRET` | *(required, 32+ chars)* | Secret for HS256 JWT signing; placeholders rejected in production. |
| `JWT_EXPIRES_IN` | `1h` | Token and cookie lifetime (`s`, `m`, `h`, or `d`). |
| `JWT_ISSUER` | `project-change-desk-api` | Expected JWT `iss` claim. |
| `JWT_AUDIENCE` | `project-change-desk-web` | Expected JWT `aud` claim. |
| `COOKIE_SECURE` | `false` (`true` in prod) | Marks cookies `Secure` (HTTPS only). |
| `COOKIE_SAME_SITE` | `lax` | `lax`, `strict`, or `none` (`none` requires `COOKIE_SECURE=true`). |
| `RATE_LIMIT_ENABLED` | `true` | Enables Express rate limiting middleware. |
| `AUTH_RATE_LIMIT_WINDOW_MS` | `900000` | Login rate-limit window in milliseconds (15 min). |
| `AUTH_RATE_LIMIT_MAX` | `10` | Max failed login attempts per IP per window. |
| `AI_RATE_LIMIT_MAX` | `20` | Max AI compare/retry requests per IP per 15 min. |
| `UPLOAD_RATE_LIMIT_MAX` | `30` | Max upload requests per IP per 15 min. |
| `API_RATE_LIMIT_MAX` | `300` | Max general API requests per IP per 15 min. |
| `SEED_DEFAULT_PASSWORD` | *(dev only)* | Password assigned by `npm run db:seed`; refuses `NODE_ENV=production`. |
| `STORAGE_DRIVER` | `local` | `local` (dev filesystem) or `s3` (S3-compatible object storage). |
| `LOCAL_UPLOAD_DIR` | `./storage/uploads` | Local upload directory outside `apps/web`. |
| `MAX_UPLOAD_SIZE_MB` | `10` | Maximum allowed file size per upload (`1`–`50` MB). |
| `S3_BUCKET` | — | Required when `STORAGE_DRIVER=s3`. |
| `S3_REGION` | `auto` | Bucket region (`auto` for Cloudflare R2). |
| `S3_ENDPOINT` | — | Custom endpoint URL for R2, Backblaze B2, or MinIO. |
| `S3_ACCESS_KEY_ID` | — | Required when `STORAGE_DRIVER=s3`. |
| `S3_SECRET_ACCESS_KEY` | — | Required when `STORAGE_DRIVER=s3`. |
| `S3_FORCE_PATH_STYLE` | `false` | Enable for MinIO / path-style S3 endpoints. |
| `S3_KEY_PREFIX` | `project-change-desk/prod` | Optional object key prefix. |
| `GROQ_API_KEY` | — | Backend-only Groq API key. |
| `GROQ_MODEL` | `openai/gpt-oss-120b` | Groq model identifier used for structured comparison. |
| `GROQ_TIMEOUT_MS` | `30000` | Timeout per AI comparison request (ms). |
| `GROQ_MAX_RETRIES` | `1` | Retry count for transient/malformed responses (`0`–`3`). |

### Frontend (`apps/web`)

| Variable | Default | Description |
|---|---|---|
| `VITE_API_BASE_URL` | `/api` | Public API base URL. Local dev uses `/api` via Vite proxy; separate-domain production sets `https://<api-domain>/api`. **Never** place secrets or API keys in `VITE_*` variables. |

---

## Database Setup and Prisma Migrations

1. Create separate development and test databases:
   ```bash
   createdb -h 127.0.0.1 -p 5432 project_change_desk
   createdb -h 127.0.0.1 -p 5432 project_change_desk_test
   ```
2. Generate the Prisma client and apply migrations:
   ```bash
   npm run prisma:generate --workspace=apps/api
   npm run db:migrate
   ```
3. Populate synthetic development data (`Organisation Alpha` — Cedar Heights; `Organisation Beta` — Maple Court):
   ```bash
   npm run db:seed
   ```
4. For production databases, apply existing migrations non-destructively:
   ```bash
   npm run db:deploy
   ```
   Never run `prisma migrate reset` or destructive schema commands against production data.

---

## Running the Application

Start both services in separate terminals:

```bash
# Terminal 1 — Backend API (http://127.0.0.1:4000)
npm run dev:api

# Terminal 2 — Frontend SPA (http://127.0.0.1:5173, proxies /api -> :4000)
npm run dev:web
```

---

## Testing and Build Commands

```bash
npm run typecheck:all   # TypeScript checks for apps/api and apps/web
npm run test:api        # Vitest + Supertest suite against TEST_DATABASE_URL (Groq mocked)
npm run build:all       # Compiles apps/api (dist/) and builds apps/web (dist/)
npm run start:api       # Starts compiled backend server (node apps/api/dist/server.js)
```

---

## Deployment Guide

### Frontend Deployment (Vercel)

The frontend is deployed as its own Vercel project from this npm workspaces monorepo. The backend API must be deployed separately, and its public HTTPS URL supplied via `VITE_API_BASE_URL`.

| Setting | Exact Value |
|---|---|
| **Framework Preset** | Vite |
| **Root Directory** | `apps/web` |
| **Install Command** | `npm install` |
| **Build Command** | `npm run build` |
| **Output Directory** | `dist` |
| **Node.js Version** | `20.x` or `24.x` (`engines.node >=20.0.0`) |
| **Environment Variable** | `VITE_API_BASE_URL=https://<your-api-domain>/api` |

**SPA Routing:** [apps/web/vercel.json](apps/web/vercel.json) rewrites all client routes (`/login`, `/projects`, `/projects/:projectId`, `/documents`, `/changes`, `/review-desk`, `/notifications`, `/settings`) to `/index.html` so direct navigation and browser refreshes work reliably, and sets security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`).

> When the Vercel frontend and Express API live on different HTTPS domains, configure `CORS_ORIGIN=https://<your-vercel-domain>`, `COOKIE_SECURE=true`, and `COOKIE_SAME_SITE=none` on the backend service.

### Backend Deployment (Render or Docker)

- **Render Blueprint:** Deploy [render.yaml](render.yaml) to provision the Node API service and managed PostgreSQL database. Configure `CORS_ORIGIN`, `GROQ_API_KEY`, and `S3_*` environment variables in the Render dashboard. Start command runs `npm run prisma:deploy --workspace=apps/api && node apps/api/dist/server.js`.
- **Docker:** Build and run [apps/api/Dockerfile](apps/api/Dockerfile) (multi-stage Node 24 LTS Alpine, non-root `node` user, built-in `HEALTHCHECK` against `/api/health/live`).
- **Persistent Object Storage:** On hosts with ephemeral filesystems, set `STORAGE_DRIVER=s3` with a private bucket (`S3_BUCKET`, `S3_REGION`, `S3_ENDPOINT`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_KEY_PREFIX`). All objects remain private and are served strictly through authenticated API download routes.
- **Health Checks:** Point container/platform health checks to `/api/health` (readiness, verifies PostgreSQL) or `/api/health/live` (liveness).

---

## Demo Accounts

When `npm run db:seed` is run locally, the following fictional accounts are created using the `SEED_DEFAULT_PASSWORD` set in your local `apps/api/.env` (never stored in the repository). In local development mode, `http://127.0.0.1:5173/dev/accounts` lists these accounts for quick reference; this route is excluded from production builds.

| Organisation | Name | Email | Role |
|---|---|---|---|
| Organisation Alpha | Maya Nair | `alpha.designer@cedar.example` | Designer |
| Organisation Alpha | David Chen | `alpha.reviewer@cedar.example` | Reviewer |
| Organisation Alpha | Priya Sharma | `alpha.marketing@cedar.example` | Marketing |
| Organisation Alpha | Rohan Mehta | `alpha.sales@cedar.example` | Sales |
| Organisation Beta | Hannah Brooks | `beta.reviewer@maple.example` | Reviewer |
