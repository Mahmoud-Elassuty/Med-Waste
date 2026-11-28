# Supabase backend migration

## 2026-11-27 — connection setup

- Keep the existing React/Vite UI, Express server, shared contracts, and customer/admin services.
- Use Supabase for persistent data and authentication, and Vercel for hosting.
- Payments remain a clearly labeled simulation; no card details or real charges. Subscription requests continue to await manual admin activation.
- Added optional Supabase configuration fields to the server and placeholders to its environment example. Saved the supplied project URL in the ignored local `server/.env`.
- At the initial setup checkpoint, API keys and database connection strings were still awaiting entry. The B1 update below supersedes that checkpoint.
- Existing domain endpoints still run through MSW. The Express server currently only implements health checks. This setup step does not yet replace mock authentication or persistence.
- Left the pre-existing untracked files in `docs/New folder/` alone.
- Validation: server TypeScript check and `git diff --check` passed. Confirmed `server/.env` is ignored by Git. No remote connectivity check was possible without keys.

## 2026-11-27–28 — B1 foundation

Started on `codex/b1-supabase-foundation`, now on `main`. **B1 complete as of 2026-11-28:** database/backend preparation and the live Vercel health check are verified. Deployment troubleshooting below is retained as history.

### Completed

- Verified the user-supplied Supabase publishable/secret keys using read-only Auth checks. Removed literal template brackets from the database password after the user's confirmation, URI-encoded it, and configured session-pooler migrations plus transaction-pooler runtime connections in ignored `server/.env`. No credentials were printed or committed.
- Confirmed the project's public schema was empty before applying two migrations. Created 20 business tables plus Prisma's migration tracking table, with the customer/admin role enum, Counter, catalog, profiles, subscriptions/events, pickups/items/history/notes, manifests, orders/items/history, inquiries/notes and settings.
- Added database constraints for money, stock, quantities, periods, weekdays, number formats and ownership shape; made history/internal notes append-only. Enabled RLS and removed browser-role privileges from all 21 public tables. Verified both connections and table protection against Supabase.
- Inserted 3 packages, 12 products, default settings and counters. Hosted database has zero users and zero orders. Catalog-only seed preserves existing data on reruns. All prices/stock remain provisional catalog content.
- Added a guarded localhost-only demo seed that imports the existing fixtures and strips credentials/sessions. Verified it against a disposable PostgreSQL 17 container, which was stopped and removed after testing.
- Corrected one mock fixture generator expression: some expired subscription examples had identical start/end dates. Their start now precedes the already-expired end. No production UI, layout, nav, checkout or auth flow changed.
- Shared Prisma pool per process; canonical `GET /api/health` with the legacy `/api/v1/health` alias, 503 on database failure, no-store responses, safe errors and shared Zod request validation. Added `INTERNAL_SERVER_ERROR` and `SERVICE_UNAVAILABLE` to the shared error union.
- Separated Node server tests from the browser/MSW setup, added isolated PostgreSQL tests, and added schema validation plus a disposable PostgreSQL job to CI. Root typecheck now builds shared types before checking the server against the workspace package boundary.
- Updated README, API-prefix/data-model documentation and `docs/backend/b1-foundation.md` with setup, seeding, security and deployment handoff instructions.

### Validation

- `npm run db:validate --workspace server`: passed.
- `npm run db:generate --workspace server`: passed.
- `npm run db:migrate --workspace server`: both migrations applied successfully to the supplied project.
- `npm run seed --workspace server -- --catalog`: passed.
- `npm run db:check --workspace server`: both connections OK; all 21 tables protected; 3 packages, 12 products, 0 users, 0 orders.
- `npm run db:status --workspace server`: schema up to date.
- Real local HTTP smoke against Supabase: `GET /api/health` → 200, `status: ok`, `db: up`.
- `npm run lint`: passed.
- `npm run typecheck`: passed.
- `npm test -- --maxWorkers=2`: 67 files passed, 541 tests passed; the existing opt-in date-matrix test was skipped (1 file / 1 test). Existing JSDOM canvas warnings remain non-failing and do not establish browser contrast results.
- `npm run test:db`: 7/7 passed on disposable local PostgreSQL, including fixture persistence, insert-only catalog rerun, duplicate demo-seed rejection, stock/money/weekday constraints, immutable audit records, anon/authenticated denial and concurrent counter increments.
- `npm run build`: passed. Test/build commands requiring esbuild were rerun with approved execution outside the sandbox after `spawn EPERM`.
- `npm run check:bundle`: passed, no mock-only markers in production browser JavaScript.
- `git diff --check`: passed.

### Initial deployment handoff (completed below)

At the initial handoff, Vercel had not been deployed or verified. Vercel MCP capabilities `get_git_deployment_context` and `create_git_project` were unavailable, so project creation proceeded with the user through the dashboard on the free tier. The hosted acceptance check is now recorded in the closeout below.

The website's business workflows remain on MSW until their respective B2–B7 implementations. B2 will use Supabase Auth; payment simulation and pending/manual activation remain the agreed behavior. Earlier unrelated untracked documents under `docs/New folder/` were left untouched.

### Vercel dashboard setup — 2026-11-28

- Restored the canonical backend, dashboard, specification and progress documentation after the remote docs deletion, with the user's agreement to retain important documentation. Duplicate documents under `docs/New folder/` remain removed; existing design references were recovered locally and remain ignored.
- Prepared the native Express deployment: `src/app.ts` exports the Express application as default, and `server/vercel.json` selects Express, installs workspace dependencies including build tools, and builds shared before server. Removed the legacy catch-all rewrite to `/api`; the native Express deployment routes requests to the application directly.
- Server project settings: Git branch `main`, root directory `server`, Express preset. Build/install commands are versioned in `server/vercel.json`; no output-directory override is needed.
- Created an ignored local `server/.env.vercel` for the user to import into the server project's Production and Preview environment settings. It contains production mode and the seven required/prepared server variables; no secret values were printed or committed. `CLIENT_ORIGIN` remains the local frontend origin until the frontend project is deployed.
- `npm run build --workspace shared` and `npm run build --workspace server` passed after the deployment changes. No full test rerun was needed for this setup step.
- Hosting acceptance is still pending: create the Vercel project and verify its actual `/api/health` response before marking B1 complete.

### First hosted build correction — 2026-11-28

- The first Vercel deployment failed with `NODE_TYPESCRIPT_ERROR` / TS2349 at `src/app.ts:17` and `:19`, for the `helmet` and `express-rate-limit` default imports. The normal workspace TypeScript build had succeeded.
- Reproduced both exact errors locally using the TypeScript language-service configuration and module resolver used by Vercel's Express builder. Its `fixConfig` applies NodeNext defaults before resolving `extends`, overriding the inherited ESNext/Bundler settings. Its mode-less resolver then resolves CommonJS declarations for these ESM imports.
- Explicitly set `target`, `module`, `moduleResolution` and `esModuleInterop` in `server/tsconfig.json` to preserve the existing compiler choices during Vercel packaging. Both reproduced diagnostics disappeared without changing the middleware or disabling type checking.
- Validation: workspace shared and server builds passed; the focused Vercel-style compiler reproduction returned zero diagnostics after the correction. Full test suites were not rerun. Remote rebuild and `/api/health` verification remain pending.

### Hosted API routing correction — 2026-11-28

- GitHub reported the corrected TypeScript deployment `b7c8b83` successful. The production alias is `https://med-waste-rho.vercel.app`.
- Direct HTTP checks found application JSON at `/` and `/api`, but a platform-level `X-Vercel-Error: NOT_FOUND` at `/api/health`. The legacy `server/api/index.ts` function coexisted with the native Express entrypoint and reserved `/api` routing.
- Removed the legacy function adapter and its TypeScript include so all application routes use the native Express entrypoint. Domain routes and responses are unchanged. Remote health acceptance will be recorded after the new deployment is verified.

### B1 closeout — 2026-11-28

- Project: `mahmoud-hassan1/med-waste`, deployed from `main`, using the generated free domain. Successful application commit: `5f0abe1`.
- Deployment: https://vercel.com/mahmoud-hassan1/med-waste/GoHAxX8P1LMxgTePQnpUaWL4NTC2 — Vercel reported success through the GitHub commit status.
- Verified the actual production URL https://med-waste-rho.vercel.app/api/health directly: **HTTP 200**, `Cache-Control: no-store`, response `{"data":{"status":"ok","db":"up","time":"2026-11-28T10:53:24.194Z"}}`.
- This confirms the hosted server can query Supabase. B1's database foundation, guarded seed, RLS and deployment health acceptance are complete. The validation counts above are the completed B1 runs; the deployment corrections additionally passed the server build and focused compiler checks, without rerunning the full test suite.
- B2 is next: real Supabase authentication and sessions. Business workflows still use MSW until their respective phases; this API currently exposes health only. Payment remains simulated and subscription activation remains manual.
