# MedWaste

MedWaste is a medical waste management platform with public pages, a customer dashboard, and an admin dashboard. This npm-workspaces monorepo contains a React/Vite client, an Express API backed by PostgreSQL/Supabase, shared TypeScript constants and Zod schemas, reusable brand and UI components, and an optional browser-only mock mode for demos.

## Prerequisites

- Node.js 20.19 or newer (Node 24 was used for initial validation; Vite 7 requires Node 20.19+).
- npm 10 or newer.
- A configured PostgreSQL/Supabase database is required for the real API. Without database variables, the health endpoint reports `db: "unconfigured"`.

## Setup

```sh
npm install
cp server/.env.example server/.env
npm run dev
```

On Windows PowerShell, copy the env template with `Copy-Item server/.env.example server/.env` on first setup only (do not overwrite configured credentials). The client runs at <http://localhost:5173>, and the API runs at <http://localhost:4000>. Visit `/` for the public landing page and `/styleguide` for the component library; customer and admin dashboard previews are available at `/app` and `/admin`. Check <http://localhost:4000/api/health> for API status; `/api/v1/health` remains an alias.

For Supabase, use the project's **Connect** panel: `DATABASE_URL` uses the transaction pooler on port 6543 (`sslmode=require&pgbouncer=true&connection_limit=2&pool_timeout=10&connect_timeout=10`); `DIRECT_URL` uses the session pooler on port 5432 (`sslmode=require&connect_timeout=10`) for migrations/seed. Replace the entire `[YOUR-PASSWORD]` placeholder and URI-encode password characters. The API checks the real database; unavailable or unconfigured production databases return HTTP 503. See [B1 setup](docs/backend/b1-foundation.md).

## Environment variables

`NODE_ENV`, `PORT`, and `CLIENT_ORIGIN` control the server runtime. `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, and `SUPABASE_SECRET_KEY` configure Supabase Auth; keep the secret key and database URLs server-side. B2 uses Supabase Auth, so custom JWT signing secrets are not needed. `client/.env.example` documents `VITE_API_URL`, the optional origin for a separately deployed API; leave it blank for the local proxy or same-origin Vercel `/api` rewrite. `VITE_API_ORIGIN` remains a deprecated alias during migration. Development uses the real API by default through Vite's `/api` proxy. Set `VITE_USE_MOCK=true` only for an intentional browser-only demo; keep it false in production. `VITE_API_PROXY_TARGET` can point the local Vite proxy at a different API port. `client/vercel.json` rewrites API calls to the existing server alias; update it if that alias changes. Never commit real `.env` files or credentials. See [B9 free deployment](docs/backend/b9-free-deployment.md) for the production steps.

The B9 public assistant supports xAI and Hugging Face. Set a fresh `XAI_API_KEY` or `HF_TOKEN` only on the server; xAI takes precedence when both are configured. `VITE_FEATURE_AI=true` shows the launcher after inference is funded. See [B9 assistant setup](docs/backend/b9-ai-assistant.md). AI inference is billed separately from Vercel hosting.

## Scripts

- `npm run dev` — start Vite and Express together.
- `npm run build` — build shared, server, and client packages.
- `npm run lint` — lint the repository.
- `npm run typecheck` — typecheck all packages.
- `npm run test` — run Vitest tests.
- `npm run test:dates` — run the timezone/date-boundary regression matrix.
- `npm run optimize:media` — regenerate the optimized hero WebP from its retained source image.
- `npm run check:bundle` — enforce client entry/chunk size budgets and check that mock-only markers are absent from production JavaScript.
- `npm run format` / `npm run format:check` — format files / check formatting.
- `npm run db:validate --workspace server` — validate the Prisma schema.
- `npm run db:migrate --workspace server` — apply committed migrations through the session pooler; never runs on API startup.
- `npm run db:check --workspace server` — check both connections, RLS/privileges, and catalog counts without printing credentials.
- `npm run check:auth --workspace server` — create a temporary customer, check real Supabase Auth flows, and delete the temporary account.
- `npm run admin:create --workspace server` — create one admin account using `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME`, and `ADMIN_PHONE` supplied only to the server process.
- `npm run seed --workspace server -- --catalog` — insert missing catalog/settings/counter records without resetting existing edits or stock.
- `npm run seed --workspace server -- --demo` — seed existing mock fixtures only into an empty localhost `medwaste_test` or `medwaste_demo` database. Hosted/production targets are rejected.
- `npm run test:db` — migration, seed, constraints, RLS and counter integration tests against an explicit disposable `TEST_DATABASE_URL`.
- `npm run test:e2e` — Playwright Chromium checks against a real API and the same disposable local test database. Install Chromium once with `npx playwright install chromium`; use a fresh `medwaste_test` database and run `npm run test:db` first.

See [B8 real API integration](docs/backend/b8-real-backend.md) for the isolated database and browser test scope.

Run CI checks with `npm run lint && npm run typecheck && npm run test && npm run build`.

## Structure

- `client/` — React, Vite, Tailwind tokens, routes, API helper, and styles.
- `server/` — Express app, Vercel entrypoint, environment config, and Prisma schema.
- `shared/` — shared constants and Zod schemas.
- `docs/medwaste-spec-v1.1.md` — supplied technical spec (source of truth).
- `docs/spec/medwaste-spec-v1_2.md` — current v1.2 decisions and open questions.
- `docs/backend/` — proposed real API contract, domain rules, data model, and mock-only behavior notes.
- `docs/progress/` — phase implementation notes and command results.
- `scripts/` — media optimization, timezone matrix, and production bundle guard scripts.
- `docs/design/` — primary MedWaste visual references. The supplementary customer design is used only for compatible account navigation details.

## Branch convention

Create one phase branch from the current `main` using `<area>-<phase>-<scope>` (for example, `admin-5-shop` or `hardening-1-performance-docs`). Merge a finished phase to `main` after its required checks pass; continue work on the explicitly selected phase branch until then.

Tailwind includes only supplied brand shades plus temporary status colors pending spec section 18.3. If a hover shade is needed in later phases, derive it from the listed base color and document the choice here.
