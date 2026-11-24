# Customer dashboard foundation

## Audit

- Both role adapters use the shared shell in `client/src/layouts/DashboardShell.tsx`; the customer and admin adapters are `CustomerLayout.tsx` and `AdminLayout.tsx`.
- The customer shell is mounted at `/app`; `/app/dashboard` redirects to `/app`. The admin shell is mounted at `/admin`, whose index redirects to `/admin/overview`.
- The signed-in role comes from the session restored through `AuthProvider` (`GET /api/auth/me`); `RequireRole` gates `/app` and `/admin`. Navigation definitions live in `client/src/lib/routes/dashboard.ts`.
- Customer navigation: Overview `/app`, Pickups `/app/pickups`, Orders `/app/orders`, Subscription `/app/subscription`, Settings `/app/settings`. Request Pickup is a page action under Pickups, not a nav item.
- Admin navigation: Overview `/admin/overview`, Customers `/admin/customers`, Pickups `/admin/pickups`, Packages `/admin/packages`, Shop `/admin/shop`, Inquiries `/admin/inquiries`, Settings `/admin/settings`.
- The customer Overview and Subscription screens are in `client/src/pages/dashboard/customer/`; other dashboard links retain their existing empty placeholder behavior.

## Work completed

- Added the customer Overview and Subscription experiences, shared dashboard UI primitives, customer data hooks, formatters, and focused interaction/accessibility tests.
- Matched the user's sidebar reference with a smooth 264px / 72px collapse, persisted state, icon-only compact rail, About and Contact links, and a bottom account/sign-out card. Fixed the collapsed-shell horizontal overflow.
- Removed duplicate page headings and the extra facility label from the top bar; the shell provides the single page title. The profile card shows the facility and account email.
- Linked the MedWaste brand in the expanded sidebar, compact rail, and mobile drawer to the public homepage (`/`).
- Kept subscription requests aligned with the F2 contract: initial plan selection creates `pending`; active plan changes and renewals create inquiries. UI actions read “Request plan” and “Request renewal”. There is no subscription checkout or payment simulation.
- Centralized mock activation in `client/src/mocks/subscriptionActivation.ts`. The handler takes `subscriptionId` and `source: 'admin' | 'payment'`; only admin activation is implemented, and the payment source is reserved without changing records. This is the integration point for the later checkout phase.
- Added pickup/order display numbers to the shared schema, mock data, and tests while preserving the existing order code contract.

## Design and scope notes

- Customer mockups under ignored `docs/design/customer/` were used as read-only visual references. They were not modified.
- The public Navbar, Footer, logo artwork, Home hero, Shop, and Packages pages were left untouched by this task.
- `docs/dashboard/customer-design-decisions.md` records the detailed content and contract decisions. `docs/CONTENT_TODO.md` records the existing public manifest wording that was intentionally left outside this task.

## Verification

- Focused tests: 3 files, 42 tests passed, including shell navigation, subscription states, admin activation, and the no-payment activation guard.
- `npm run lint`: passed.
- `npm run typecheck`: passed for shared, server, and client.
- `npm run test -- --reporter=dot`: 35 files and 216 tests passed.
- `npm run build`: passed. Vite reports one existing large-chunk advisory (>500 kB); it does not fail the build.
- `git diff --check`: passed. The public Navbar, Footer, brand artwork, Home hero, Shop, and Packages files have no changes in this task.
