# B9 — Free Vercel deployment

This phase uses two Hobby Vercel projects from the same GitHub repository: the existing Express server project (`med-waste`, root directory `server`) and a Vite client project (root directory `client`). Their free `*.vercel.app` domains include HTTPS; no purchased domain is required. Keep **Include source files outside of the Root Directory** enabled in both projects so the `shared` workspace builds. Both projects use the committed `vercel.json` files. The server project already has the production alias `https://med-waste-rho.vercel.app`; the client rewrite points `/api/*` to that alias. Recheck the alias before deployment and update `client/vercel.json` if it changes.

The browser must call its own origin at `/api`, so leave `VITE_API_URL` and `VITE_API_ORIGIN` unset or empty in the Vercel client project. The client rewrite forwards `/api/*` to the server while preserving the browser-visible client URL. The server refresh cookie has no `Domain`, is `HttpOnly`, `Secure` in production, `SameSite=Lax`, and uses `/api/auth` as its path. Set `CLIENT_ORIGIN` on the server to the exact client URL, without a trailing slash, so CORS and origin checks accept login, refresh and logout. Never put Supabase secret keys, database URLs or AI keys in a `VITE_` variable.

## Vercel environment variables

Server project, production: `NODE_ENV=production`, `CLIENT_ORIGIN=https://<client>.vercel.app`, `DATABASE_URL` (Supabase transaction pooler, port 6543), `DIRECT_URL` (session pooler, port 5432), `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, and `SUPABASE_SECRET_KEY`. Use the existing `server/.env.example` for formats. `DATABASE_URL` and `DIRECT_URL` are runtime connection strings here; the build does not migrate or seed. Leave `HF_TOKEN` and `XAI_API_KEY` unset until a working AI account is ready.

Client project, production: `VITE_USE_MOCK=false`, `VITE_FEATURE_AI=false`; `VITE_API_URL` and `VITE_API_ORIGIN` must be unset or empty. Vite embeds these values at build time, so redeploy after a change.

## Database migration and backups

The existing `.github/workflows/ci.yml` checks Prisma schema validity, lint, typecheck, tests and build on pushes and pull requests. `.github/workflows/production-db.yml` runs automatically when a migration file is pushed to `main` and can also be started manually on `main`. It makes an encrypted backup, uploads the encrypted artifact, then runs `prisma migrate deploy` with production GitHub secrets. This keeps migration and admin creation out of the Vercel build and server startup. Configure GitHub Actions environment `production` with `PRODUCTION_DATABASE_URL`, `PRODUCTION_DIRECT_URL`, and a strong `BACKUP_PASSPHRASE`. The passphrase must be kept outside GitHub as well; without it, backups cannot be restored. Commit migrations separately and wait for this workflow to pass before promoting code that depends on them.

`.github/workflows/backup.yml` can make a weekly encrypted export on the free plan. Set repository variable `BACKUP_ENABLED=true` to activate the schedule, or dispatch it manually. It uses `pg_dump` from the PostgreSQL 17 container and includes the application `public` schema plus Supabase `auth` identities. GitHub artifacts expire after 30 days (7 days for pre-migration backups), so download retained copies to a separate secure location. These exports do not include Supabase Storage object bytes. To inspect a backup, download the `.gpg` artifact, decrypt locally with the passphrase, then run `pg_restore --list` against the decrypted dump. Restore only into a disposable database first, after reviewing roles, extensions and Supabase-managed objects.

Supabase Free does not provide managed daily backups. The workflow above is the free logical-backup path; it does not provide point-in-time recovery.

## Admin account and acceptance

The real admin account is created only with `npm run admin:create --workspace server` using `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME` and `ADMIN_PHONE` in a local ignored environment file. Run it once if the production account does not exist. Do not run the demo seed in production or store the password in GitHub Actions or Vercel.

After both projects are ready and the migration workflow succeeds:

1. Open the server `/api/health`: expect HTTP 200 with `db: up`.
2. Open the client root and a deep link such as `/shop`: both should load through the SPA rewrite.
3. Open client `/api/health`: expect the same health JSON through the external rewrite.
4. Register a new customer using the client URL, refresh the page, verify the session persists, then log out.
5. Sign in with the real admin account, confirm admin-only pages load, then log out. Do not enter credentials in this document or a chat.
6. Inspect browser network traffic: auth calls must target the **client** `/api/auth/*`; the refresh cookie should be stored for the client host with `HttpOnly`, `Secure`, `SameSite=Lax` and `/api/auth` path.

The existing disposable customer check can verify the live same-origin path and remove its temporary account afterward: `npm run check:auth --workspace server -- https://med-waste-client.vercel.app`. With the real admin credentials only in ignored `server/.env`, run `npm run check:admin --workspace server -- https://med-waste-client.vercel.app` to check login and role guards through the same client URL. Both commands use the `/api` rewrite; neither prints a password.

The client and server projects may each build from the same Git commit. Production deployments follow the repository's configured production branch, so merge the tested deployment branch to that branch only after the environment variables, migration and checks are ready.
