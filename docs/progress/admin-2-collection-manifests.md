# Admin 2: collection and manifests

## Audit

- The admin and customer shells share `client/src/layouts/DashboardShell.tsx`, wrapped by `client/src/layouts/AdminLayout.tsx` for admin.
- `client/src/routes/router.tsx` mounts the admin pages; `client/src/routes/dashboardRoutes.tsx` defines the nested dashboard routes.
- Before this work, `/admin/pickups` showed the pickups hub, `/admin/pickups/:pickupId` showed pickup detail, and `/admin/pickups/manifests` was a placeholder. All admin pickup paths retain “Pickups” in the shell topbar and highlighted admin nav item through `getDashboardPage()`.
- Public Navbar/Footer/logo/Home, packages, and shop were not changed.

## Implementation

- Replaced the Manifests placeholder with a responsive list, searchable by manifest number or verification code, with Cairo date-range filters, URL state, 12-row pagination, newest-first ordering, copy fallback, and real loading/empty/error/no-results states.
- Added `/admin/pickups/manifests/:number` as a nested route modal. It preserves list filters, shows manifest metadata and actual weights, links to the pickup and public verification page, and reports unknown numbers without replacing the list.
- Enabled Create pickup from both the pickup hub and manifest list. The drawer searches customers accessibly, gates submission on an active subscription, shows plan weekdays and off-plan warnings, collects streams/estimates/address/city/note, defaults confirmation on, and shows weekly usage. The mock endpoint validates the Saturday-start weekly cap and returns next available dates for the UI after a limit response.
- Enabled Record collection from the pickup list action menu and scheduled pickup detail. The modal supports actual weights, removing requested streams, adding other streams, optional “Collected by” name, Cairo date/time, total/overage estimates, and a focused validation summary. The mock flow first transitions to `collected` and creates one immutable manifest, then calls the separate completion endpoint. Completion failure can be retried without issuing another manifest. Query invalidation makes the completed pickup and manifest available to the customer APIs immediately.
- Pickup details prefer the address and city saved on an admin-created pickup, with the customer profile as fallback.

## Shared contract and mock API

- Extended `CollectPickupInput` with optional `collectedAt` and `collectedBy`; selected streams are unique, actual weight is positive and at most 5,000 kg, and the payload accepts one through six streams. Streams removed before recording are omitted; additional streams preserve `estimatedKg: 0` in pickup history and manifest calculations.
- Extended `Pickup` with optional address and city and `Manifest` with optional collector display name.
- Tightened admin pickup creation input with required address/city, bounded notes, unique stream estimates, and a `confirmed` option. Server mock validation checks the active subscription, Cairo date, and weekly cap; confirmation appends the scheduled status transition.
- No driver/team identity or `driverName` field was added. The generic collector label and `collectedBy` property follow the active UI requirement while keeping the binding design decision against driver/team concepts.
- A payment flow, checkout, server backend, public site copy, and manifest PDF generation remain out of scope.

## Tests and QA

- Updated pickup lifecycle tests to cover added/removed streams, manifest creation at collection, separate completion, and customer visibility.
- Added admin API coverage for confirmed pickup creation, pickup-specific address, weekly-cap details, and customer visibility.
- Added UI coverage for collection/create validation focus, stream editing, list filtering and pagination, route modal behavior, unknown manifests, forced states, and axe checks.
- Added Cairo datetime conversion and clipboard fallback tests.
- The viewport/state matrix and the real-browser QA limitation are recorded in [admin-qa-checklist.md](../dashboard/admin-qa-checklist.md).

## CONTENT_TODO

No additions. New copy is operational and avoids unverified treatment, certification, compliance, or performance claims.

## Files created

- `client/src/lib/copyText.ts`
- `client/src/lib/copyText.test.ts`
- `client/src/pages/dashboard/admin/CreatePickupDrawer.tsx`
- `client/src/pages/dashboard/admin/PickupManifestModalRoute.tsx`
- `client/src/pages/dashboard/admin/RecordCollectionDialog.tsx`
- `docs/dashboard/admin-qa-checklist.md`
- `docs/progress/admin-2-collection-manifests.md`

## Files changed

- `shared/src/schemas/domain.ts`, `shared/src/pickups.ts`, `shared/src/__tests__/pickups.test.ts`
- `client/src/mocks/handlers.ts`, `client/src/mocks/api.test.ts`
- `client/src/hooks/useAdminPickups.ts`, `client/src/lib/queryKeys.ts`, `client/src/lib/admin/pickups.ts`, `client/src/lib/admin/pickups.test.ts`, `client/src/lib/i18n/en.ts`
- `client/src/components/dashboard/Card.tsx`, `client/src/components/ui/Modal.tsx`, `client/src/components/ui/Toast.tsx`, `client/src/test/setup.ts`
- `client/src/pages/dashboard/admin/PickupActionMenu.tsx`, `PickupDetailPage.tsx`, `PickupManifestsPage.tsx`, `PickupsPage.tsx`, `PickupsPage.test.tsx`
- `client/src/routes/dashboardRoutes.tsx`, `client/src/routes/router.tsx`

## Verification

- `npm run lint` — passed.
- `npm run typecheck` — passed.
- `npx vitest run --testTimeout=15000 --reporter=dot` — passed: 46 test files, 312 tests.
- `npm run build` — passed for shared, server, and client. Vite reports the existing main bundle is above its 500 kB advisory threshold; build output is successful.
- Vitest prints JSDOM canvas `getContext()` notices from axe checks; these are test-environment notices and did not fail the suite.
- Browser-rendered checks for every requested width are not available in this environment; the QA checklist records DOM-based viewport coverage and the remaining manual visual check.
