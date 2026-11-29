# B8 — Real API integration

The client now calls the Express API by default. The local Vite proxy forwards `/api` to `http://localhost:4000`; `VITE_API_URL` may point to a separately deployed server. Set `VITE_USE_MOCK=true` only for an intentional browser-only demo. Production builds do not start the mock worker.

The disposable PostgreSQL suite migrates and seeds a local `medwaste_test` database, then uses Supertest against the Express app to check public catalog schemas, customer and admin schemas, role boundaries, and the public manifest verification shape. Supabase authentication is stubbed only inside this isolated contract suite so the real API routes and database still run.

Playwright starts its own API on port 4200 and Vite on port 5178, with mock mode disabled. It checks public catalog pages, a guest cart and demo order, the Contact endpoint, and protected route redirection. The browser suite requires `TEST_DATABASE_URL` with a local `medwaste_test` or `medwaste_demo` database. Run `npm run test:db` first, then `npm run test:e2e`. Neither suite should target hosted or production data.

The public waste classification guide remains curated static content. Authenticated browser flows require live Supabase Auth credentials and are covered separately by the B2 auth check script; the B8 browser suite exercises public and guest paths against the real API.
