# Admin 4: Overview work queue

## Audit and references

- Branch: `admin-4-overview`.
- The shared shell and admin route table live in `client/src/layouts/DashboardShell.tsx`, `client/src/routes/router.tsx`, and `client/src/routes/dashboardRoutes.tsx`.
- The overview route is `/admin/overview`; the admin navigation remains Overview, Customers, Pickups, Packages, Shop, Inquiries, Settings.
- Admin list APIs and hooks are in `client/src/lib/api.ts`, `client/src/hooks/useAdminPickups.ts`, and `client/src/mocks/handlers.ts`. Existing pickup confirm/create and subscription activation dialogs were reused.
- Visual reference files found under the ignored `docs/design/admin/overview/` directory: `overviewdefault (2).html`, `overviewquiet (2).html`, `overviewloading.html`, `overviewerror (1).html`. No separate mobile reference was present.

## Implementation

- Added a shared `buildAdminOverview(data, now, settings)` model and unit tests for Cairo dates, Saturday-start weeks, count definitions, ordering/caps, quiet state, low-stock/renewal settings, admin-only activity, and relative time. The client reuses the same shared `todayInCairo` helper.
- Extended shared overview, subscription-event, inquiry-handler, and order-history contracts; added subscription lifecycle events to the centralized subscription operation module.
- Seeded the requested busy day using existing customer data, with two additional admin actors; derived the quiet dataset by a pure transformation.
- Added the admin-only overview endpoint, DEV-only `scenario=quiet` and `state=loading|error`, overview query/refetch and invalidation, work queue UI, exact-day `on=YYYY-MM-DD` pickup filtering, and responsive/axe tests.
- Reconciled stale admin design decisions: manifests are implemented, and collector attribution uses `collectedBy`. Customer pickup and manifest cards show “Collected by <name>” only when that value exists; the seeded manifest and customer detail tests cover both present and absent values. Older design text now uses the shared field name.
- Order display numbers follow `ORD-YYYY-NNNN`; the existing F2 verification `code` remains `OR-YYYY-NNNNNN`.

## Deviation and content notes

- The HTML references contain legacy dashboard framing and unsupported labels; the UI follows the binding work-queue requirements and keeps the existing dashboard shell and token system.
- Overview actions use the existing Confirm date, Create pickup, and Activate plan dialogs. No fallback links were needed.
- No `docs/CONTENT_TODO.md` entries were added.
- `docs/dashboard/admin-qa-checklist.md` now has an Overview state-by-width matrix. Its automated tests set all six requested widths and run axe; a real-browser layout/focus-order pass remains unverified because JSDOM does not calculate Tailwind layout.

## Verification

- `npm run lint`: passed.
- `npm run typecheck`: passed for shared, server, and client.
- `npm test -- --maxWorkers=2`: 51 test files passed, 385 tests passed. The default worker count caused unrelated per-test timeout noise; limiting concurrency completed cleanly.
- `npm run build`: passed. Vite emitted a non-blocking warning that one minified chunk exceeds 500 kB.
