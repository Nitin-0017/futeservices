# Project Change Desk — API (`apps/api`)

Express 5 + TypeScript + PostgreSQL + Prisma 6 backend for Project Change Desk.

## Scripts

- `npm run dev` — Run with `tsx watch` on `http://127.0.0.1:4000`
- `npm run build` — Compile TypeScript to `dist/`
- `npm run start` — Run compiled production server (`node dist/server.js`)
- `npm run typecheck` — Strict TypeScript check
- `npm run prisma:generate` — Generate Prisma Client
- `npm run prisma:migrate` — Apply local schema migrations
- `npm run prisma:deploy` — Deploy committed migrations
- `npm run db:seed` — Run idempotent development seed (refuses `NODE_ENV=production`)
- `npm run test` — Run Vitest + Supertest suite against `TEST_DATABASE_URL`

## Document Storage & Uploads

- Local development files are stored outside `apps/web` under `LOCAL_UPLOAD_DIR` (default `apps/api/storage/uploads`, gitignored).
- Supports UTF-8 `.txt` and text-based `.pdf` (extracted via `unpdf`), up to `MAX_UPLOAD_SIZE_MB` (default `10` MB).
- Original files are written immutably with exclusive creation (`wx`, mode `0600`) and SHA-256 checksums.

## AI Comparison (`src/ai/`)

- Backend-only Google Gemini integration (`@google/genai`) configured via `GEMINI_API_KEY`, `GEMINI_MODEL`, `GEMINI_TIMEOUT_MS`, and `GEMINI_MAX_RETRIES`.
- All AI responses use Gemini structured JSON output (`responseJsonSchema`) validated with Zod (`src/ai/comparison.schema.ts`) and deduplicated before persistence.
- Automated tests mock the Gemini provider so `npm test` consumes zero API credits.

See the root [README.md](../../README.md) for setup, environment variables, endpoint summary, live Gemini test steps, authentication strategy, and tenant isolation architecture.
