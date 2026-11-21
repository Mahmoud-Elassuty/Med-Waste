# MedWaste

Phase 1 frontend foundation for the MedWaste medical waste management platform. This npm-workspaces monorepo includes a React/Vite client, an Express API, shared TypeScript constants and Zod schemas, reusable brand and UI components, and public, customer, driver, and admin layouts. Business workflows are not implemented yet.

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

On Windows PowerShell, copy the env template with `Copy-Item server/.env.example server/.env`. The client runs at <http://localhost:5173>, and the API runs at <http://localhost:4000>. Visit `/` for the public landing page and `/styleguide` for the component library; role layout previews are available at `/app/dashboard`, `/driver`, and `/admin/overview`. Check <http://localhost:4000/api/v1/health> for API status.

For Supabase, set `DATABASE_URL` to the Supabase transaction pooler connection string (usually port 6543, with `pgbouncer=true&connection_limit=1`) and `DIRECT_URL` to the direct connection string (usually port 5432). Find both in Supabase Project Settings → Database → Connection string. The API checks the database with Prisma when `DATABASE_URL` is set.

## Environment variables

Copy `server/.env.example` to `server/.env`. `NODE_ENV`, `PORT`, and `CLIENT_ORIGIN` control the server runtime; `DATABASE_URL` and `DIRECT_URL` come from Supabase. Generate distinct random values for `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, and `CRON_SECRET` (for example, with a password manager). The JWT and cron secrets are included now for validated configuration and must be replaced before deployment. `client/.env.example` documents `VITE_API_ORIGIN`, an optional API origin for split-domain deployments; the local Vite proxy uses localhost and leaves it blank. For Vercel, replace the example server deployment URL in `client/vercel.json` with the deployed server project URL so `/api/v1/*` reaches the server.

## Scripts

- `npm run dev` — start Vite and Express together.
- `npm run build` — build shared, server, and client packages.
- `npm run lint` — lint the repository.
- `npm run typecheck` — typecheck all packages.
- `npm run test` — run Vitest tests.
- `npm run format` / `npm run format:check` — format files / check formatting.
- `npm run seed` — phase 0 placeholder; no demo/business records are seeded.

Run CI checks with `npm run lint && npm run typecheck && npm run test && npm run build`.

## Structure

- `client/` — React, Vite, Tailwind tokens, routes, API helper, and styles.
- `server/` — Express app, Vercel entrypoint, environment config, and Prisma schema.
- `shared/` — shared constants and Zod schemas.
- `docs/medwaste-spec-v1.1.md` — supplied technical spec (source of truth).
- `docs/design/` — primary MedWaste visual references. The supplementary customer design is used only for compatible account navigation details.

Tailwind includes only supplied brand shades plus temporary status colors pending spec section 18.3. If a hover shade is needed in later phases, derive it from the listed base color and document the choice here.
