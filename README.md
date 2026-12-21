# Project Change Desk

AI-powered document change intelligence and approval platform for real-estate development companies.

> **Current milestone:** Phase 2 complete — Express + TypeScript backend, PostgreSQL + Prisma relational schema with composite tenant foreign keys, HTTP-only JWT authentication with CSRF protection and server-side logout revocation, multi-tenant isolation, RBAC enforcement, automated security/workflow tests, and live frontend integration.

## Architecture Overview

```
futesevices_project/
├── package.json              # npm workspaces root
├── .env.example              # Safe environment variable template (no real secrets)
├── apps/
│   ├── web/                  # React 18 + Vite 6 + TypeScript + Tailwind CSS v4 SPA
│   └── api/                  # Express 5 + TypeScript + PostgreSQL + Prisma 6 API
│       ├── prisma/
│       │   ├── schema.prisma # 11+ relational models with composite tenant FKs
│       │   ├── migrations/   # Committed SQL migrations
│       │   └── seed.ts       # Idempotent dev-only seed (refuses production)
│       ├── src/
│       │   ├── config/       # Zod env validation & Prisma singleton
│       │   ├── controllers/  # HTTP layer
│       │   ├── middleware/   # Request ID/logger, auth/CSRF/RBAC, validation, error handler
│       │   ├── routes/       # Express REST router
│       │   ├── schemas/      # Zod request schemas
│       │   ├── services/     # Tenant-scoped business & Prisma data services
│       │   ├── types/        # Express Request augmentation
│       │   └── utils/        # Errors, JWT, logger (with redaction), DTO mappers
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
| `GET /api/projects/:projectId/documents` | Authenticated | Lists documents for project in caller's org |
| `GET /api/documents/:documentId` | Authenticated | Fetches single document (404 if outside caller's org) |
| `GET /api/documents/:documentId/versions` | Authenticated | Lists versions and clauses for document in caller's org |
| `PATCH /api/notifications/:notificationId/read` | Authenticated + CSRF | Marks role-scoped notification as read |
| `POST /api/notifications/read-all` | Authenticated + CSRF | Marks all caller role notifications as read |
| `POST /api/changes/:changeId/decision` | **Reviewer only** + CSRF | Records approval/rejection in a transaction with audit log & notifications |

## Authentication, Tenant Isolation & RBAC Strategy

- **Authentication:** Short-lived (`1h`) HS256 JWT stored exclusively in an `HttpOnly`, `SameSite=Lax` (`Secure` in production) cookie (`pcd_session`). Never stored in `localStorage`. Logout increments `User.tokenVersion` in PostgreSQL, invalidating previously issued tokens server-side.
- **CSRF protection:** Double-submit cookie pattern (`pcd_csrf` cookie matched against `X-CSRF-Token` header) enforced on all authenticated mutating requests.
- **Password hashing:** `bcryptjs` (cost factor 12) with constant-time dummy comparison on unknown emails and generic 401 messages to prevent account enumeration.
- **Two-layer Multi-Tenant Isolation:**
  1. **Application layer:** `authenticate` loads the active `Membership` from PostgreSQL and attaches verified `organisationId` to `req.auth`. All service queries filter strictly on `organisationId: req.auth.organisationId`, ignoring any client-supplied org ID and returning safe `404` for cross-tenant IDs.
  2. **Database layer:** Tenant-owned models define `@@unique([id, organisationId])` and child models link via composite foreign keys `[parentId, organisationId]`. PostgreSQL rejects cross-organisation relationships at the constraint level.

### Role Permission Matrix

| Capability | Designer | Reviewer | Marketing | Sales |
|---|---|---|---|---|
| Read org projects & documents | Yes | Yes | Yes | Yes |
| View pending changes | Yes | Yes | No | No |
| Approve / reject changes | No (403) | Yes | No (403) | No (403) |
| View approved Marketing changes | Yes | Yes | Yes | No |
| View approved Sales changes | Yes | Yes | No | Yes |
| Receive role-scoped notifications | Yes | Yes | Yes | Yes |

## Known Limitations (Queued for Phases 3–6)

- **Document uploads (Phase 3):** TXT and text-based PDF upload endpoints and storage abstraction are not implemented yet.
- **AI comparison (Phase 4):** OpenAI structured version comparison, Zod output validation, and retry handling are not implemented yet.
- **Interactive Review Desk UI (Phase 5):** The reviewer-only `POST /api/changes/:changeId/decision` endpoint is implemented and tested, but interactive approve/reject buttons and comment forms in the frontend Review Desk UI will be wired in Phase 5.
- **Deployment & rate limiting (Phase 6):** Production hosting config and login rate limiting remain to be added.

## Phased Roadmap

- [x] **Phase 0** — Workspace inspection & architecture plan
- [x] **Phase 1** — Project structure, editorial design system, app shell, login, role-aware navigation, Project Office & Project Dossier
- [x] **Phase 2** — Express API, PostgreSQL + Prisma schema & migrations, idempotent seed, HTTP-only JWT auth + CSRF, server-side tenant isolation, RBAC & automated tests
- [ ] **Phase 3** — TXT & text-based PDF uploads, file validation, immutable version storage
- [ ] **Phase 4** — OpenAI structured comparison engine, Zod schema validation, retry-safe failure handling
- [ ] **Phase 5** — Interactive Review Desk approval/rejection UI and department feed polish
- [ ] **Phase 6** — Production config, rate limiting, deployment & demo guide
