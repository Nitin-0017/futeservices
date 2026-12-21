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

See the root [README.md](../../README.md) for setup, environment variables, endpoint summary, authentication strategy, and tenant isolation architecture.
