# B1 — Supabase database and Express foundation

## Scope and phase boundary

- Canonical API prefix: `/api`; legacy `/api/v1/health` remains available.
- B1 exposes health only. Existing public/customer/admin screens still use their existing mock contracts until B2–B7 implement real endpoints. No visual changes are included.
- Exactly two roles: customer and admin. Supabase Auth will own credentials in B2; no custom password hashes, signing secrets or persisted mock sessions are introduced.
- Payments remain simulated. The subscription record defaults to pending; activation remains an explicit admin action. `checkoutMode=simulated` is a marker, not proof of payment.
- Use free Supabase/Vercel plans and generated hosting domains. No paid domain or plan upgrade is required by this implementation.

## Database setup

Put settings only in ignored `server/.env`, using the names in `server/.env.example`. Do not overwrite an existing configured file with the template.

- `DATABASE_URL`: transaction pooler, 6543, TLS, `pgbouncer=true`, a small per-process connection limit (currently 2), connection and pool timeouts of 10 seconds.
- `DIRECT_URL`: session pooler, 5432, TLS, used for migrations and seed. Despite its historical variable name this uses the session pooler to support IPv4 environments.
- URI-encode password characters. The example's square brackets are not part of the password.
- `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`: project configuration. The secret key and both database URLs must never be included in `VITE_*` settings or browser bundles.

From the repository root:

```sh
npm ci
npm run build --workspace shared
npm run db:validate --workspace server
npm run db:generate --workspace server
npm run db:migrate --workspace server
npm run seed --workspace server -- --catalog
npm run db:check --workspace server
```

Migrations run explicitly, not at process startup or per HTTP request. Only deploy reviewed migration files; use `prisma migrate deploy` from CI for later releases. Never use reset against the hosted database.

## Integrity and access

- Twenty business tables plus Prisma's migration tracking table. Money uses bounded safe integer piasters (`BigInt` storage), weights use `Decimal(18,6)`, event times use UTC `timestamptz`, pickup dates use SQL `DATE`.
- Constraints cover prices, stock, quantities, weekdays, subscription periods, guest/authenticated order ownership shape, handling metadata, and unique human numbers/SKUs/verification codes.
- Status histories, subscription events and internal notes reject UPDATE/DELETE. Future services append history in the same transaction as the state change.
- Every current public table has RLS enabled and table privileges revoked from `PUBLIC`, `anon`, and `authenticated`. There are no permissive browser policies.
- Prisma uses a privileged server database connection, which bypasses RLS. B2–B7 must enforce role and customer ownership on every API query; a Supabase JWT does not automatically scope Prisma queries. Do not expose raw Prisma queries or Supabase service keys to the browser.
- Schema regression and real PostgreSQL tests check RLS/revocation coverage. Every later migration that adds a table must add its protection before exposing data.
- API validation uses the shared Zod schemas. Unexpected server exceptions return generic messages, not database details. The existing process-local limiter is an initial safety measure, not a distributed abuse control; production auth/contact controls are part of B2/B7.

## Seeds and tests

`--catalog` imports the existing catalog, settings and zero-valued yearly counters. Inserts skip existing rows: re-running cannot reset inventory, prices, or admin edits. Product prices/stock and package prices remain provisional content and must be confirmed before live service.

`--demo` imports the existing browser fixtures, validates them using shared schemas and strips credentials/session tokens. It is allowed only against localhost databases named `medwaste_test` or `medwaste_demo`, never in production. It rejects reseeding populated operational tables; create a fresh disposable database instead. B1 corrected expired mock subscription examples that previously had identical start/end dates.

The default Vitest run separates Node server tests from browser/MSW tests. Database tests run separately, require explicit `TEST_DATABASE_URL`, migrate a disposable database, seed it and check data, constraints, immutable history, browser denial and concurrent Counter increments. They never use `server/.env` as a fallback. CI creates its own PostgreSQL 17 service for this suite.

Example PowerShell setup (local test credentials only):

```powershell
docker run --detach --rm --name medwaste-b1-test --publish 127.0.0.1:55432:5432 --env POSTGRES_DB=medwaste_test --env POSTGRES_USER=medwaste_test --env POSTGRES_PASSWORD=local-test-only postgres:17-alpine
$env:TEST_DATABASE_URL = 'postgresql://medwaste_test:local-test-only@127.0.0.1:55432/medwaste_test?connection_limit=4'
npm run test:db
docker stop medwaste-b1-test
```

Wait for PostgreSQL readiness before the test command. Use a new disposable container for each full integration run; stopping a container created with `--rm` removes its test data.

## Verified Vercel deployment

The user created the free-tier Vercel project `mahmoud-hassan1/med-waste` through the dashboard. Application commit `5f0abe1` deployed successfully from `main`. The live URL https://med-waste-rho.vercel.app/api/health returned **HTTP 200**, `status: ok`, and `db: up` on 2026-11-28 at 10:53:24 UTC. B1 hosting acceptance is complete. Vercel management MCP tools remain unavailable; GitHub commit statuses and direct HTTP checks were used to verify the deployment.

Use root directory `server` and the Express preset. Vercel's native Express entrypoint is the default-exported application in `server/src/app.ts`; the local port listener remains available. Do not add a parallel `server/api` function directory: it reserves `/api` routing and can prevent nested paths from reaching Express. `server/vercel.json` configures dependency installation and builds the shared workspace before the server. Keep the default access to files outside the root directory enabled so the shared workspace can be included. Leave build/install/output overrides disabled in the dashboard to use the committed configuration. No migration or seed runs during deployment.

Configure `NODE_ENV=production`, the approved `CLIENT_ORIGIN`, the runtime database URL and project settings as server-only variables for Production and Preview. The ignored local `server/.env.vercel` prepared for this setup can be imported through the dashboard's Import .env control; it must never be committed or included in screenshots. Update the frontend origin after the frontend is deployed. Keep migration credentials out of the browser and out of normal request handling.

For later deployments, verify the actual generated Vercel URL with `GET /api/health` returning HTTP 200 and `db: up`. Client/server same-origin rewrites and real auth cookies are handled in subsequent phases; do not point the live UI at a health-only API.
