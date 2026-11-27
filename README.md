# MedWaste

MedWaste is a medical waste management platform with public pages, a customer dashboard, and an admin dashboard. This npm-workspaces monorepo contains a React/Vite client, an Express API scaffold, shared TypeScript constants and Zod schemas, reusable brand and UI components, and browser-only mock workflows for development.

## Prerequisites

- Node.js 20.19 or newer (Node 24 was used for initial validation; Vite 7 requires Node 20.19+).
- npm 10 or newer.
- PostgreSQL/Supabase is optional for local development. Without database variables, the health endpoint reports `db: "unconfigured"`.

## Setup

```sh
npm install
cp server/.env.example server/.env
npm run dev
```

On Windows PowerShell, copy the env template with `Copy-Item server/.env.example server/.env`. The client runs at <http://localhost:5173>, and the API runs at <http://localhost:4000>. Visit `/` for the public landing page and `/styleguide` for the component library; customer and admin dashboard previews are available at `/app` and `/admin`. Check <http://localhost:4000/api/v1/health> for API status.

For Supabase, set `DATABASE_URL` to the Supabase transaction pooler connection string (usually port 6543, with `pgbouncer=true&connection_limit=1`) and `DIRECT_URL` to the direct connection string (usually port 5432). Find both in Supabase Project Settings → Database → Connection string. The API checks the database with Prisma when `DATABASE_URL` is set.

## Environment variables

Copy `server/.env.example` to `server/.env`. `NODE_ENV`, `PORT`, and `CLIENT_ORIGIN` control the server runtime; `DATABASE_URL` and `DIRECT_URL` come from Supabase. Generate distinct random values for `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` before deployment. The values in `server/.env.example` are placeholders. `client/.env.example` documents `VITE_API_URL`, the optional origin for a separately deployed API; leave it blank for the local Vite `/api` proxy. `VITE_API_ORIGIN` remains a deprecated alias during migration. Keep `VITE_USE_MOCK=false` in production; enabling it intentionally includes the in-memory MSW demo API. For Vercel, replace the example server deployment URL in `client/vercel.json` with the deployed server project URL so `/api/v1/*` reaches the server. Never commit real `.env` files, credentials, or deployment secrets; commit only the example templates.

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
- `npm run seed` — phase 0 server-side database seed placeholder; the browser MSW demo data is separate and in-memory.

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
