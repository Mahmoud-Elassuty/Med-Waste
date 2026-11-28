# Admin Pickups hub — progress report

## Scope and audit

- Reused the existing shared dashboard shell and admin navigation. Added `/admin/pickups`, `/admin/pickups/:id`, and `/admin/pickups/manifests`; the manifests page is a placeholder for the later phase.
- Kept the existing seven pickup statuses and customer routes. Admin date confirmation/rescheduling accepts any Cairo date from today onward; dates outside the plan weekday rule show a warning only. Customer request eligibility rules remain in place.
- Reviewed the customer dashboard design decisions, the v1.2 pickup specification and delta, and the ignored admin HTML references. `docs/dashboard/admin-design-decisions.md` records the binding decisions for this phase.

## Implementation

- Added the admin pickup list with status tabs, search and filters, summary cards, responsive rows/cards, pagination, loading/empty/error states, and development-only state forcing.
- Added pickup detail with customer/profile information, item weights, named status-history actors, customer-visible action history, internal admin notes, and dialogs for date confirmation, rescheduling, missed pickups, and cancellation.
- Added the manifests placeholder and shared monthly calendar. Kept customer pickup eligibility in its existing wrapper while moving reusable calendar rendering and Cairo date helpers into shared modules.
- Added typed admin pickup hooks/API calls and mock endpoints for pickup actions, customers, subscriptions, manifests, and private notes. Private notes are stored separately and never included in customer pickup responses.
- Updated shared status-history and admin action/note contracts. Seeded 8 requested pickups, 14 scheduled pickups (including two overdue and one due today), 23 completed pickups with manifests, and cancelled/missed examples; existing customer seed accounts remain.
- Added API, helper, route/shell, and UI tests, including date restrictions, customer privacy, internal notes, status history, responsive states, and axe checks.

## Files

- Added `client/src/components/dashboard/MonthCalendar.tsx`, `client/src/hooks/useAdminPickups.ts`, `client/src/lib/admin/pickups.ts` and its tests, `client/src/lib/calendar.ts`, and the admin pickup list/detail/action/manifests pages and tests.
- Added `docs/dashboard/admin-design-decisions.md`.
- Updated dashboard calendar/table/stat primitives, customer calendar integration, API/query keys/routes, mock handlers and data, shared pickup schemas/tests, translations, and dashboard route tests.
- Added the approved Radix dropdown-menu dependency used by pickup row actions.

## Verification

- `npm run lint` — passed.
- `npm run typecheck` — passed for shared, server, and client.
- `npm test -- --reporter=dot --maxWorkers=1` — passed: 45 test files, 298 tests.
- `npm run build` — passed for shared, server, and client. Vite reports a 566 kB minified chunk size warning; build completes successfully.
- `git diff --check` — passed. axe/JSDOM emits expected `HTMLCanvasElement.getContext` “not implemented” stderr messages; the related accessibility assertions pass.
- Responsive and accessibility checks use JSDOM viewport fixtures at mobile and desktop widths; no real-browser visual QA was run in this phase.

## Follow-up boundary

Collection recording remains a later phase. This work does not add unsupported dispatch concepts or alter customer pickup request limits.
