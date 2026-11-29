# B7: Inquiries and admin overview

The real API now accepts `POST /api/inquiries` without authentication. It validates the shared inquiry contract, limits submissions to five per ten minutes per client, and discards requests with a filled `website` honeypot while returning the same success shape. The contact page already has a matching hidden field.

Admin-only routes provide `GET /api/admin/inquiries`, `PATCH /api/admin/inquiries/:id`, `GET /api/admin/inquiries/:id/notes`, and `POST /api/admin/inquiries/:id/notes`. Notes stay in the admin-only table and never appear in public inquiry responses.

`GET /api/admin/overview` reads current customers, plans, pickups, products, orders, inquiries, events, manifests, and admin settings from Supabase PostgreSQL. It uses the shared `buildAdminOverview` function, so the dashboard's queue and activity rules match the mock contract.

Verification: `npm run typecheck -w @medwaste/server`, `npm run build -w @medwaste/server`, and `npm run check:inquiries -w @medwaste/server` passed. The live check confirms a Contact submission appears in the admin inbox and overview, then confirms note creation, handled status, protected access, and honeypot behavior. It removes temporary records and its temporary admin account afterward.

The submission limiter uses the current Express in-memory store. On Vercel, limits are per warm function instance rather than shared across instances. A shared store should replace it if abuse becomes a problem.
