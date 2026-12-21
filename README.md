# Project Change Desk

AI-powered document change intelligence and approval platform for real-estate development companies.

> **Current milestone:** Phase 0 (Inspection & Architecture Plan) + Phase 1 (Foundation, Design System, Application Shell, Login, Role-Aware Navigation, Project Office & Project Dossier).
> Backend database, authentication, file uploads, OpenAI comparison, and approval mutations are intentionally deferred to Phases 2–5.

## Product Purpose

Project Change Desk gives real-estate development teams a calm, editorial workspace to:
1. Upload versioned project briefs without overwriting baselines.
2. Compare revisions and inspect structured differences backed by source evidence.
3. Separate explicit document changes from inferred departmental impacts.
4. Route proposed changes through a dedicated Review Desk for approval or rejection.
5. Release approved changes only to affected departments (Marketing, Sales) with an audit trail.

## Architecture Plan

```
futesevices_project/
├── package.json              # npm workspaces root
├── .env.example              # Safe environment variable template
├── apps/
│   ├── web/                  # React + Vite + TypeScript + Tailwind CSS v4 + Radix/shadcn-style UI
│   └── api/                  # Phase 2 scaffold (Express + TypeScript + PostgreSQL + Prisma)
```

### Planned Stack
- **Frontend:** React 18, Vite 6, TypeScript, Tailwind CSS v4, React Router v7, customized shadcn/ui primitives (Radix UI), Lucide React, cmdk, React Hook Form + Zod.
- **Backend (Phase 2):** Node.js, Express, TypeScript, PostgreSQL, Prisma ORM, JWT auth + bcrypt/argon2 password hashing, strict organisation-scoped RBAC.
- **AI (Phase 4):** Backend-only OpenAI API with Zod-validated structured JSON outputs, explicit-vs-inferred labelling, source quote preservation, and retry-safe error handling.

### Design System — Editorial Document Workspace
- Canvas: `#F4F3EF`
- Surface: `#FFFFFF`
- Primary ink: `#252D2B`
- Secondary / muted text: `#777D77`
- Hairline borders: `#DFE1DC`
- Primary accent: `#789581`
- Semantic statuses (always paired with icon + text label): muted amber (Pending), muted green (Approved), muted red (Rejected), neutral stone (Unchanged).
- Typography: Inter + IBM Plex Mono for file names, section references, and version identifiers.

## Running Locally (Phase 1)

```bash
npm install
npm run dev
```

Open the printed local URL (default `http://localhost:5173`).

### Typecheck & Production Build

```bash
npm run typecheck
npm run build
```

## Development Test Accounts (Synthetic Data Only)

The public `/login` screen contains no test accounts or internal development notes. When running locally with `npm run dev`, open `http://127.0.0.1:5173/dev/accounts` (strictly gated by `import.meta.env.DEV` and excluded from production builds) or use the bottom-left session switcher inside the sidebar to inspect role-aware navigation and tenant isolation:

| Organisation | Account | Email | Role |
|---|---|---|---|
| Organisation Alpha | Maya Nair | `alpha.designer@cedar.example` | Designer |
| Organisation Alpha | David Chen | `alpha.reviewer@cedar.example` | Reviewer |
| Organisation Alpha | Priya Sharma | `alpha.marketing@cedar.example` | Marketing |
| Organisation Alpha | Rohan Mehta | `alpha.sales@cedar.example` | Sales (optional preview) |
| Organisation Beta | Hannah Brooks | `beta.reviewer@maple.example` | Reviewer |

> **Isolation preview:** Signing in as Beta Reviewer shows **only** `Maple Court` (`v1.0` baseline). Navigating directly to `/projects/prj-cedar-heights` is blocked. Backend enforcement will be implemented in Phase 2.

## Phased Roadmap

- [x] **Phase 0** — Workspace inspection & architecture plan
- [x] **Phase 1** — Project structure, editorial design system, app shell, login, role-aware navigation, Project Office & Project Dossier
- [ ] **Phase 2** — Express API, PostgreSQL + Prisma schema & migrations, seed script, JWT auth, server-side tenant isolation & RBAC
- [ ] **Phase 3** — TXT & text-based PDF uploads, file validation, immutable version storage & preview API
- [ ] **Phase 4** — OpenAI structured comparison engine, Zod schema validation, retry-safe failure handling
- [ ] **Phase 5** — Reviewer approve/reject workflow, required comments, audit logs, in-app notifications & approved department feeds
- [ ] **Phase 6** — Automated isolation/workflow tests, production config, deployment & demo guide
