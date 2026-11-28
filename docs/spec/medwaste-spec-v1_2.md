# MedWaste specification v1.2 (delta from v1.1)

This document records only decisions introduced for the contracts and mock API phase. Read it together with [v1.1](../medwaste-spec-v1.1.md); where they conflict, this delta takes precedence. No page redesign or production authentication/backend work is included in this phase.

## Roles and accounts

- The only application roles are `customer` and `admin`. Driver is removed everywhere: there is no driver role, profile, route, navigation, or driver-only endpoint.
- Admin accounts are seeded only. Public registration can create customer accounts only.
- Mock sessions use an opaque client-held token. Password hashing and real authentication are deferred; this behavior is for development and tests only.

## Dashboard routes

- The customer dashboard canonical route is `/app`; the former `/app/dashboard` route redirects to `/app` for existing links.
- The admin dashboard remains at `/admin` (which redirects to its Overview page).

## Money and catalog

- Persist money as integer piasters (`100` piasters = `1` EGP). API contracts use explicit `*Piasters` fields; conversion and display go through the shared money helper. Do not use floating point for stored or calculated money.
- Packages and products are seeded from the current client catalog. The existing public presentation DTO may expose EGP numbers after the typed client converts the validated piaster contract.

## Subscription and pickup access

- Subscription statuses are exactly `pending | active | expired | cancelled`. `past_due` and `gracePeriodDays` are removed.
- Subscription fields are `customerId`, `packageId`, `status`, `currentPeriodStart`, and `currentPeriodEnd` (the period dates are nullable until the admin activates it).
- Only `active` customers may request pickups. Every other state returns HTTP 403 with `SUBSCRIPTION_REQUIRED`.
- Subscription activation, expiry, and extension are manual admin actions. There is no payment provider, payment field, invoice, cron job, auto-renewal, notification bell/email, or monthly report job in this version.

## Pickup lifecycle

- Main states: `requested -> scheduled -> collected -> completed`. Side states: `cancelled`, `missed`, and `rescheduled`; rescheduling records the rescheduled event and returns the pickup to `scheduled` with a replacement date.
- Every state change appends a `PickupStatusHistory` record with `from`, `to`, actor, note, and timestamp. Creating a pickup records its initial `requested` state with `from: null`.
- Pickup dates must be one of the selected package's `pickupWeekdays` (JavaScript weekday numbers, Sunday `0` through Saturday `6`). `WEEK_START` is Saturday (`6`).
- A customer may cancel only while a pickup is `requested` or `scheduled`. Admins may schedule, collect, complete, miss, cancel, and reschedule pickups subject to valid state transitions.
- The weekly pickup maximum is `package.pickupsPerWeek`. Each item has a waste type and estimated kilograms. Collection requires actual kilograms for every item.
- Missing facility address or city blocks a customer's first pickup request; both become required before that request.
- When a pickup becomes `collected`, create its manifest with actual item weights. The pickup can then transition to `completed`.

## Manifests

- Manifest numbers are sequential and formatted `MW-YYYY-000001`, with a counter per year.
- Each manifest has a public random verification code and actual-weight items. Verify through `GET /api/manifests/verify/:code`.
- PDF generation is deferred to the backend phase. Public verification returns operational manifest data only and must not expose customer phone, email, address, or contact name.

## Shop and inquiries

- Any authenticated account may order products without a subscription. Order states are exactly `placed -> confirmed -> delivered`, or `cancelled`; there are no payment fields.
- Validate all requested quantities, compute totals from the current catalog, check stock, and decrement stock as one operation when placing an order. A failed stock check changes nothing.
- A public contact request creates an inquiry with status `new`; admins can mark it `handled`.

## API and mock behavior

- The mock API is REST/JSON under `/api`. Validate incoming request data and outgoing response data with the shared Zod schemas. Errors use `{ code, message, details? }` and the shared error codes: `SUBSCRIPTION_REQUIRED`, `PICKUP_LIMIT_REACHED`, `INVALID_TRANSITION`, `VALIDATION_ERROR`, `NOT_FOUND`, `UNAUTHORIZED`, and `FORBIDDEN`.
- Successful endpoint responses use the v1.1 `{ data }` envelope; errors use the direct v1.2 error shape above.
- Browser mocks start only when `import.meta.env.DEV` or `VITE_USE_MOCK=true`. Tests use an MSW Node server. Simulated latency is 150–400 ms outside tests and disabled in tests.
- The in-memory database is seeded with one admin, six demo customers with mixed subscription statuses, about fifteen pickups across lifecycle states, a few manifests, orders, and inquiries. It imports the existing client package and product catalog. A development-only reset function restores the seed.
- A typed fetch client and centralized TanStack Query keys/hooks form the screen-facing data boundary. The mock can later be replaced by a real service without changing screen component props.

## Customer profile

- Signup requires `facilityName`, `contactName`, `email`, and `phone`.
- Address and city are optional at signup and required before the customer's first pickup request.

## Open items

These details are not settled by v1.2 and should be confirmed before a real backend is built:

1. Whether a cancelled or missed pickup consumes the package's weekly quota. The mock excludes cancelled pickups and counts missed pickups.
2. Whether the allowed weekday is evaluated in the customer's facility timezone. The mock treats `YYYY-MM-DD` as a calendar date and uses its UTC weekday; no timezone field exists yet.
3. The renewal period length and date policy. The mock requires the admin to submit explicit period dates rather than assuming a billing duration.
4. Which manifest fields should be visible on the public verification page beyond number, collection time, waste types, weights, and total.
5. Required password policy, account recovery, and session expiry for real authentication. Mock passwords use a development-only minimum-length validation.
6. Whether ordering should support guest checkout. The current mock requires an authenticated account because all order routes are under `/api/me`.
7. Whether an admin may create orders on behalf of customers, and whether cancelling an order restores stock. The mock restores stock for an admin cancellation before delivery.
8. Whether the contact inquiry's facility field is required or optional. The mock accepts it as optional.
