# Backend API contract bridge

## Status and route prefix

B1 chooses `/api` as the canonical prefix to preserve the existing typed client and MSW contract. Express serves `GET /api/health` with the legacy `/api/v1/health` alias. Business tables and migrations now exist in PostgreSQL; non-auth domain endpoints below still describe the F2 client/MSW contract until B3–B7 implement them. Success responses use `{ data }`; errors use the shared top-level `{ code, message, details? }` shape. Health reports 503 with a minimal health payload when unavailable.

## Authentication and common response shape

- All successful domain responses use `{ "data": <validated value> }`.
- Errors use `{ "code": string, "message": string, "details"?: unknown }`, validated by the shared `apiErrorSchema`.
- Use `401 UNAUTHORIZED` for missing/invalid sessions, `403 FORBIDDEN` for role denial, and `403 SUBSCRIPTION_REQUIRED` for pickup access gated by subscription state.
- Public registration creates customers only. Admin accounts are created through a manual server script. B2 uses Supabase Auth for credentials and sessions; the browser keeps the access token in memory and receives the refresh token as an HttpOnly cookie.
- Request and response shapes are defined by `shared/src/schemas/domain.ts` and `shared/src/schemas/index.ts`; the typed client validates both ends.

## Existing client/MSW endpoints

| Area | Method and path | Access | Contract notes |
| --- | --- | --- | --- |
| Auth | `POST /api/auth/register`, `POST /api/auth/login` | Public | Shared `registerInputSchema` / `loginInputSchema`; returns a session envelope. |
| Auth | `POST /api/auth/refresh` | Refresh cookie | Rotates the Supabase refresh token; returns a new session envelope. |
| Auth | `GET /api/auth/me`, `POST /api/auth/logout`, `POST /api/auth/change-password` | Signed in | Identity comes from Supabase Auth and role from the database. Logout revokes the refresh session. |
| Catalog | `GET /api/packages`, `GET /api/products?featured=&limit=`, `GET /api/waste-types` | Public | Money in contracts uses integer piasters; public DTO conversion is in the typed client. |
| Contact | `POST /api/inquiries` | Public | Creates a `new` contact inquiry; facility is optional under the current mock. |
| Manifest | `GET /api/manifests/verify/:code` | Public | Returns only the public manifest DTO; must not expose contact details or facility address. |
| Customer profile | `GET /api/me/profile`, `PATCH /api/me/profile`, `GET /api/me/settings` | Customer | Profile patch is partial and non-empty; email is the login identity. |
| Customer plan | `GET /api/me/subscription`, `POST /api/me/subscription` | Customer | Plan selection/change/renewal is a request and remains `pending`; no payment fields. |
| Customer pickups | `GET /api/me/pickups`, `POST /api/me/pickups`, `GET /api/me/pickups/:id`, `POST /api/me/pickups/:id/cancel` | Customer | Only active subscriptions may request; requests use scheduled date, waste streams, estimated kg, and optional note. |
| Customer records | `GET /api/me/manifests`, `GET /api/me/orders`, `POST /api/me/orders` | Customer | Signed-in orders are tied to the customer account; no payment data is stored. |
| Guest shop orders | `POST /api/guest/orders` | Public | Mock product checkout accepts contact and delivery details without an account; admin order records retain the guest contact snapshot. A production guest-order policy and abuse controls must be defined before implementation. |
| Admin overview/settings | `GET /api/admin/overview`, `GET /api/admin/settings`, `PUT /api/admin/settings`, `PATCH /api/admin/account` | Admin | Settings and account updates use shared schemas. |
| Admin customers | `GET /api/admin/customers`, `GET /api/admin/customer-subscriptions`, `GET /api/admin/customers/:id`, `GET /api/admin/customers/:id/subscription`, `PATCH /api/admin/customers/:id` | Admin | Customer profile and subscription summaries. |
| Admin customer notes | `GET /api/admin/customers/:id/notes`, `POST /api/admin/customers/:id/notes` | Admin | Append-only internal notes. |
| Admin subscriptions | `POST /api/admin/customers/:id/subscription/{activate,expire,extend,change-package,cancel}` | Admin | Manual actions only. Activation dates are explicit; no assumed billing cadence. |
| Admin pickups | `GET /api/admin/pickups`, `POST /api/admin/pickups`, `GET /api/admin/pickups/:id` | Admin | Includes admin-created pickup records and detail. |
| Admin pickup notes/actions | `GET/POST /api/admin/pickups/:id/notes`; `POST /api/admin/pickups/:id/{schedule,collect,complete,miss,reschedule,cancel}` | Admin | Each valid transition appends history; collection creates a manifest. |
| Admin manifests | `GET /api/admin/manifests` | Admin | Full operational manifest records. |
| Admin orders | `GET /api/admin/orders`, `GET /api/admin/orders/:id`, `PATCH /api/admin/orders/:id`, `POST /api/admin/orders/:id/{confirm,deliver,cancel}` | Admin | Order status transitions and cancellation behavior follow v1.2; there are no payment fields. |
| Admin shop | `GET/POST /api/admin/products`, `PATCH/DELETE /api/admin/products/:id`, `GET /api/admin/packages`, `PATCH /api/admin/packages/:id` | Admin | Product stock and package catalog management. |
| Admin inquiries | `GET /api/admin/inquiries`, `PATCH /api/admin/inquiries/:id`, `GET/POST /api/admin/inquiries/:id/notes` | Admin | Inquiry status is `new` or `handled`; notes are append-only. |

## Integration requirements

1. Reuse the shared schemas as the transport contract; move them to a backend-neutral workspace only if the build boundary requires it.
2. Keep piasters as integers in storage and API writes. Convert to EGP only for public presentation.
3. Preserve role checks on every protected endpoint and ownership checks on `/api/me/*` records.
4. For stock changes, order creation and decrement must be one database transaction. A failed stock check must not partially change inventory.
5. Supabase Auth owns passwords and sessions. The API verifies bearer tokens with Supabase and checks roles against `User.role` in PostgreSQL. Browser MSW remains a development-only fixture.
6. Keep subscription activation behind one domain handler such as `activateSubscription(subscriptionId, source: 'admin' | 'payment')`. Only `admin` is implemented in F2; add a payment source only with a separately approved payment integration and server-side verification.

## B1 prefix decision

Keep `/api` throughout the client, proxy, and eventual Vercel rewrite. Preserve `/api/v1/health` only as the scaffold's compatibility alias; no domain route renaming is required.
