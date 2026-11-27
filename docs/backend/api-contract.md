# Backend API contract bridge

## Status and route prefix

The typed client and browser MSW handlers currently define the domain contract under `/api`. The Express application is only a health-check scaffold: it registers `GET /api/v1/health`, has a Prisma `Counter` model, and returns the shared `{ data }` success envelope. The client proxy currently forwards `/api` to the server without adding `/v1`. Before the first real domain endpoint ships, choose one canonical versioned base (recommended: `/api/v1`) and update the API client, proxy, deployment rewrites, and contract tests together. Until then, the paths below describe the existing F2 client/MSW contract, not implemented Express routes.

## Authentication and common response shape

- All successful domain responses use `{ "data": <validated value> }`.
- Errors use `{ "code": string, "message": string, "details"?: unknown }`, validated by the shared `apiErrorSchema`.
- Use `401 UNAUTHORIZED` for missing/invalid sessions, `403 FORBIDDEN` for role denial, and `403 SUBSCRIPTION_REQUIRED` for pickup access gated by subscription state.
- Public registration creates customers only. Admin accounts are seeded. The F2 mock uses an opaque client token; it is not a production session design.
- Request and response shapes are defined by `shared/src/schemas/domain.ts` and `shared/src/schemas/index.ts`; the typed client validates both ends.

## Existing client/MSW endpoints

| Area | Method and path | Access | Contract notes |
| --- | --- | --- | --- |
| Auth | `POST /api/auth/register`, `POST /api/auth/login` | Public | Shared `registerInputSchema` / `loginInputSchema`; returns a session envelope. |
| Auth | `GET /api/auth/me`, `POST /api/auth/logout`, `POST /api/auth/change-password` | Signed in | Session identity, logout, and mock password update. |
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
5. Use database-backed sessions, password hashing, rate limits, and audit records in the backend phase; none are provided by browser MSW.
6. Keep subscription activation behind one domain handler such as `activateSubscription(subscriptionId, source: 'admin' | 'payment')`. Only `admin` is implemented in F2; add a payment source only with a separately approved payment integration and server-side verification.

## Version disagreement to resolve

The v1.2 mock specification says domain routes live under `/api`, while the current Express scaffold mounts only `/api/v1/health`. The typed client currently uses `/api`. This is intentional documentation of the current mismatch, not a claim that the mock paths are already served by Express.
