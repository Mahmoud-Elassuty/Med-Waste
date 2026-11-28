# Domain rules for the real backend

This document consolidates the v1.2 decisions and current F2 mock behavior. The v1.2 delta takes precedence over conflicting v1.1 text.

## Accounts and permissions

- There are exactly two roles: `customer` and `admin`. There is no driver identity, route, permission, or data model.
- Public registration can create customers. Admin accounts are seeded and managed outside public signup.
- Customer `/api/me/*` reads and writes must be scoped to the authenticated customer, never to a client-supplied customer ID.
- Admin routes require an admin session. Public catalog, contact inquiry submission, and manifest verification remain public.

## Money and catalog

- Persist money as integer piasters; `100` piasters equals `1` EGP. Never store or calculate persisted amounts in floating point.
- Package and product content begins from the current client catalog. The public display DTO may convert validated piaster values to EGP at the client boundary.
- Products marked inactive or with insufficient stock cannot be ordered.
- Order quantity validation, total calculation from current catalog prices, and stock decrement are atomic. A failed request leaves all stock unchanged.

## Subscriptions and pickups

- Subscription states: `pending`, `active`, `expired`, `cancelled`.
- A plan request, plan change, or renewal request remains `pending` until an admin takes the explicit manual action. Current request labels are neutral (“Request plan” / “Request renewal”).
- Activation, expiry, extension, package change, and cancellation are admin actions. Period start/end are supplied explicitly; the backend must not invent a monthly period.
- The activation domain handler is the one future payment integration point: `activateSubscription(subscriptionId, source: 'admin' | 'payment')`. The mock accepts only `admin`; no payment provider, callback, or payment UI is part of F2.
- Only `active` customers can request pickups. Other subscription statuses return `403 SUBSCRIPTION_REQUIRED`.
- A pickup follows `requested → scheduled → collected → completed`, with `cancelled`, `missed`, and `rescheduled` side states. Validate each transition and append actor, from/to state, timestamp, note, and reason to status history.
- Customer cancellation is allowed while requested or scheduled. Admins may perform the configured schedule/collect/complete/miss/cancel/reschedule actions subject to valid transitions.
- Dates must be selected package weekdays, encoded as JavaScript weekday numbers (Sunday `0` through Saturday `6`). Week display starts Saturday (`WEEK_START = 6`). The mock treats date-only values as UTC calendar dates.
- Enforce the package weekly pickup limit. The mock excludes cancelled pickups from the quota and counts missed pickups; confirm this policy before production.
- Address and city are optional at signup but required before a customer's first pickup request. Collection requires actual kg for every waste item.
- When collection is recorded, create the manifest from actual weights; the pickup may then transition to completed.

## Manifests, shop orders, inquiries

- Manifest numbers use `MW-YYYY-000001` with a per-year counter. Verification codes are random and public verification returns only number, issue/collection date, facility name, waste streams, recorded weights, total, and issuer. It must exclude phone, email, address, and contact name.
- PDF generation is deferred. There are no invoice downloads or payment records in this version.
- Shop orders require authentication but do not require a subscription. States are `placed`, `confirmed`, `delivered`, or `cancelled`; never add payment fields to this F2 contract.
- The mock restores stock for admin cancellation before delivery. Confirm the intended production cancellation/stock policy before implementing it.
- A public contact form creates an inquiry with status `new`; admins may mark it `handled` and append internal notes.

## Open decisions from v1.2

Resolve before production behavior is frozen: quota treatment of cancelled/missed pickups; facility timezone for pickup weekdays; renewal period length; public manifest fields; real password recovery and session expiry; guest checkout; admin-created orders and cancellation stock behavior; and whether the contact inquiry facility value is required.
