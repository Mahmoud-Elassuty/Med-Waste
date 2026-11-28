# Customer pickups

**Status:** Complete  
**Branch:** `customer-2-pickups`  
**Date:** 2026-11-24

## Scope audit

Customer pickup work is routed under the existing authenticated customer shell at `/app`. The implemented routes are:

- `/app/pickups` — pickup history and status filters.
- `/app/pickups/new` — request a pickup.
- `/app/pickups/:pickupId` — pickup details and timeline.
- Existing dashboard catch-all behavior remains in place; the admin shell and its routes are unchanged.

Authentication and customer role enforcement continue through the existing `RequireRole` guard and F2 mock API hooks. This task did not change authentication, API contracts, or the public site shell. No repository `AGENTS.md` was present.

## Implemented

- Added a responsive pickup list with summary counts, status tabs, search, newest-first ordering, eight-item pagination, query-string synchronization, loading/error/empty/no-results states, and detail links.
- Added a Saturday-first, keyboard-operable calendar. Available dates follow the active package’s pickup weekdays and weekly quota; existing pickups and unavailable dates are represented in the calendar.
- Added the request form for date, waste streams, estimated weight, collection address/city, and handover notes. It validates through the shared request schema, reports field/API errors accessibly, updates missing profile collection details before submitting, and presents a request confirmation.
- Added unsaved-request navigation confirmation and clear handling for subscription-required and weekly-limit responses.
- Added pickup detail view with status history, relevant timeline events, estimated/actual weight comparison, collection details, and manifest verification link. Cancellation is offered only for requested or scheduled pickups and requires confirmation.
- Added DEV-only loading, empty, and error states using `?state=loading|empty|error`.
- Added focused helpers for URL state, sorting/filtering/pagination, month-grid construction, package-date availability, weekly quota availability, and timeline generation.
- Updated only the shared presentation/helper pieces needed by pickup pages. The shared pickup contract schema remains unchanged; the shared date predicate now accepts package pickup weekdays.

## Contract and design decisions

The request starts in the existing `requested` state and remains governed by the F2 API behavior. The implementation does not add a driver, vehicle/container assignment, pickup time window, new API endpoint, or payment behavior. The visual mockups were treated as references; ignored design assets were not modified.

## Files

New:
- `client/src/components/dashboard/PickupCalendar.tsx`
- `client/src/lib/customer/pickups.ts`
- `client/src/lib/customer/pickups.test.ts`
- `client/src/pages/dashboard/customer/PickupsPage.tsx` and its test
- `client/src/pages/dashboard/customer/PickupDetailPage.tsx` and its test
- `client/src/pages/dashboard/customer/RequestPickupPage.tsx` and its test
- This progress report

Updated:
- Customer dashboard route registration and lazy imports.
- Customer data mutation hooks.
- Shared pickup-date predicate and customer date/timeline/table helpers.
- English strings and existing customer pickup logic tests.
- Router route coverage.

## Verification

- `npm run lint` — passed.
- `npm run typecheck` — passed for shared, server, and client.
- `npm test -- --reporter=dot --testTimeout=15000` — passed: 39 test files, 238 tests.
- `npm run build` — passed for shared, server, and client. Vite emitted a large-chunk advisory for a bundle over 500 kB; output was generated successfully.
- `git diff --check` — passed.

The full test suite needed the longer timeout because of concurrent suite load; the two pickup test files also passed independently.
