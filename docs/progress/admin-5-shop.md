# Admin 5 — Shop

## Delivery status — 26 November 2026

Implementation is present on `admin-5-shop`, based on `71e871e` (Admin Overview). The user requested the report and stopped further testing during final verification. No further test runs were started after that instruction. This is **not a fully verified completion**: the remaining checks and known findings are listed below. Changes are uncommitted.

## Implemented

- Products at `/admin/shop`: shared catalog, URL-driven search/category/stream/visibility/low-stock filters, pagination, table/mobile cards, named visibility switches, and add/edit/delete flows.
- Product drawer: shared Zod validation, create-only SKU, EGP price input, stock, waste streams, focused errors, unsaved-change warning, image preview/upload and limits.
- Orders at `/admin/shop/orders`: placed counts, status tabs, search, All time date default, Cairo date ranges, newest-first pagination and mobile cards.
- Detail at `/admin/shop/orders/:id`: immutable item snapshots, total, customer/profile link, delivery address fallback, delivery notes, status timeline and confirm/deliver/cancel dialogs.
- Action notes appear in the customer order timeline. Successful mutations invalidate affected admin, public catalog and customer queries.
- Shared pure stock helpers drive both Shop and Overview. A shared pure transition function owns order transitions; cancellation restores remaining catalog stock atomically.
- Twelve catalog products, including one hidden, two positive low-stock products and one out-of-stock product. Seventeen orders: six placed, three confirmed, six delivered, two cancelled. Existing demo identities and catalog IDs/SKUs preserved.

## Design references read

The user's `docs/design/admin/orders/` location superseded the attachment's `admin/shop/` path. All 20 HTML references were read with embedded image data stripped:

- `addproductdrawer.html`
- `cancelorderdialog.html`
- `confirmorderdialog.html`
- `deleteproductdialog.html`
- `editproducterrordrawer.html`
- `markdelivereddialog.html`
- `orderdetaildelivered.html`
- `orderdetailplaced.html`
- `ordersempty.html`
- `orderserror.html`
- `ordersloading.html`
- `ordersmobile.html`
- `ordersnoresults.html`
- `ordersplaced.html`
- `productsdefault.html`
- `productsempty.html`
- `productserror.html`
- `productsloading.html`
- `productslowstock.html`
- `productsnoresults.html`

Decisions and conflicts were appended under **Admin shop** in `docs/dashboard/admin-design-decisions.md`.

## Contracts and mock API

- Added `shared/src/shop.ts`: configurable stock helpers, order action types, pure `transitionOrder`, and catalog money formatting using the existing piaster conversion.
- Added optional order delivery notes (maximum 300 characters). Existing name, SKU and price snapshots were already present and remain authoritative.
- Added shared product write/image/SKU validation, immutable-SKU PATCH schema, delete response schema and order-action input schema.
- Added `DELETE /api/admin/products/:id`, `GET /api/admin/orders/:id`, and `POST /api/admin/orders/:id/confirm|deliver|cancel` with typed clients/hooks.
- Retained the legacy order PATCH endpoint as a compatibility wrapper around the same transition/stock logic.
- Product duplicate SKU errors have a field-level response. Public products continue to exclude hidden items; admin reads include them.
- Deleted catalog items retain their order snapshots. Cancellation restores items still present in the catalog without resurrecting deleted products.
- Uploads are mock-only data URLs held in memory: JPEG/PNG/WebP, maximum 500 KB, non-blocking warning above 120 KB or away from 4:3.

## Files created

- `shared/src/shop.ts`
- `shared/src/__tests__/shop.test.ts`
- `client/src/hooks/useAdminShop.ts`
- `client/src/lib/admin/shop.ts`
- `client/src/lib/admin/shop.test.ts`
- `client/src/lib/customer/orders.tsx`
- `client/src/mocks/shop.test.ts`
- `client/src/components/dashboard/statusContrast.test.ts`
- `client/src/routes/adminLinks.test.ts`
- `client/src/pages/dashboard/admin/shop/ShopShared.tsx`
- `client/src/pages/dashboard/admin/shop/ProductsPage.tsx`
- `client/src/pages/dashboard/admin/shop/ProductDrawer.tsx`
- `client/src/pages/dashboard/admin/shop/OrdersPage.tsx`
- `client/src/pages/dashboard/admin/shop/OrderDetailPage.tsx`
- `client/src/pages/dashboard/admin/shop/OrderActionDialog.tsx`
- `client/src/pages/dashboard/admin/shop/Shop.test.tsx`
- `docs/progress/admin-5-shop.md`

## Files changed

- `shared/src/index.ts`, `shared/src/schemas/domain.ts`, `shared/src/adminOverview.ts`
- `client/src/lib/api.ts`, `client/src/lib/queryKeys.ts`, `client/src/lib/i18n/en.ts`, `client/src/lib/routes/dashboard.ts`
- `client/src/mocks/db.ts`, `client/src/mocks/handlers.ts`, `client/src/mocks/api.test.ts`
- `client/src/components/dashboard/ResponsiveTable.tsx`
- `client/src/components/dashboard/StatusBadge.tsx` and StatusBadge.test.tsx
- `client/src/components/dashboard/StreamChip.tsx`
- `client/tailwind.config.ts`
- `client/src/routes/dashboardRoutes.tsx`, `client/src/routes/router.tsx`
- `client/src/pages/dashboard/admin/CustomerDetailPage.tsx`, `client/src/pages/dashboard/admin/OverviewPage.test.tsx`
- `client/src/pages/dashboard/customer/OrdersPage.tsx`
- `client/src/layouts/DashboardShell.test.tsx`, `client/src/pages/public/Shop.test.tsx`
- `docs/dashboard/admin-design-decisions.md`, `docs/dashboard/admin-qa-checklist.md`

The public Shop implementation, Packages, Navbar, Footer, logo, Home hero and dashboard shell implementation were not changed. The public Shop test expectations changed to account for the intentionally hidden product. The customer Orders change extracts reusable helpers and exposes customer-visible history notes required by this phase.

## Reference deviations

- Real catalog names/copy replace sample color/material names and claims. Existing JPG assets remain; the brief's WebP path example did not match the repository assets.
- Visibility uses the existing `isActive` contract field, avoiding a second competing visibility field.
- Confirmed/cancelled detail and product mobile variants reuse the shared layout because separate references were absent.
- The Orders badge counts placed orders, and the date filter defaults to All time, as specified.
- At intermediate desktop widths, new Shop tables may scroll internally to preserve readable columns. Mobile cards remain below `md`; measured pages had no horizontal overflow.
- No mockup preview controls, notifications, payment flow or stock reservation were added. Public-cart out-of-stock enforcement remains in the later checkout phase.

## Links

- Customer detail Recent orders now links to real `/admin/shop/orders/:id` pages; its View all link includes `status=all`.
- Overview Review/activity links already pointed to these detail paths and now resolve to the implemented pages. Its low-stock link opens the product filter.
- The static admin-link guard scans direct href, to, and navigate literals in client/src against the registered router; it passes with no unmatched links.
- Browser navigation previously confirmed the Shop sidebar item and title on implemented Shop routes.

## Closeout — 26 November 2026

- Added text-only AA variants while retaining status dots and tinted background tokens: status-accepted-text #2A7474, status-ontheway-text #2B6BAF, status-cancelled-text #646A78, status-missed-text #C0352B, and status-stock-out-text #686E7C. StatusBadge applies the variants to Confirmed, Pending, Cancelled, Expired, and Missed. The real-browser measurements before the fixes were 4.14:1, 4.03:1, and 4.27:1 for Confirmed, Cancelled, and Out of stock. The new pure WCAG test checks every subscription, pickup, order and inquiry badge, Low/Out stock tags, stream chips and Hidden visibility tag. Ratios calculated against the measured backgrounds are at least 4.5:1; no post-fix browser sweep was run, per instruction.
- Low stock used an undefined bg-status-requested/10 utility; it now uses the existing status-scheduled/10 token.
- Reopened in-memory data URL images display the existing Current product image label; a regression test covers the drawer.
- Static admin-link guard passes. The pickup lifecycle test now chooses a Cairo-relative date allowed by the customer's package and avoids its seeded weekly pickups.
- Final commands: npm run lint passed; npm run typecheck passed; npm test -- --maxWorkers=2 passed (57 files, 480 tests); npm run build passed (1001 modules transformed). Vite reported a 603 KB chunk above its 500 KB advisory threshold.
- git diff --check passed. The build was run outside the sandbox after Vite/esbuild hit spawn EPERM inside it.

## Content TODO

No additions to `docs/CONTENT_TODO.md`. All new UI copy uses `en.ts`; no new product claims, payment copy or placeholder contact information was introduced.
