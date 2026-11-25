# Admin dashboard design decisions

These decisions bind the admin screens in this phase and future admin work. The written pickup specification in the current task takes precedence over older HTML mockup content.

## Binding decisions

1. No driver, route, team, or fleet concepts or fields are introduced in this phase. Show the admin/customer actor for actions using the status-history name.
2. No containers column or container names, sizes, or colors. Pickup items show waste stream, estimated kilograms, and actual kilograms only.
3. Show the customer's profile contact person and phone, collection address and city, and pickup handover notes. Do not use “on-site contact.”
4. Pickup statuses are exactly `requested`, `scheduled`, `collected`, `completed`, `cancelled`, `missed`, and `rescheduled`. The main timeline reads Requested, Scheduled, Collected, Completed; the Scheduled event description is “Date confirmed by <admin name>”. Missed, Cancelled, and Rescheduled to <date> are separate history entries.
5. Actions: requested → Confirm date and Cancel; scheduled → Record collection (later phase), Reschedule, Mark as missed only on/after the scheduled date, and Cancel; missed → Reschedule; collected/completed/cancelled are view-only. Requested pickups cannot be rescheduled.
6. Admins may schedule/reschedule any date from today onward. Dates outside plan pickup weekdays show a non-blocking warning. Admin schedule/reschedule do not enforce plan weekdays or weekly pickup limits. Customer request restrictions remain unchanged.
7. Customer-visible action notes are stored on status history and remain visible to the customer. Admin-only `PickupNote` records are separate entries (`id`, `pickupId`, `text` max 1000, `authorId`, `authorName`, `createdAt`) served only by admin GET/POST note endpoints; never embed them in pickups or any `/api/me/*` response.
8. Pickup status history includes a display `actorName` and `actorRole`, while retaining the existing actor identity fields for compatibility. Display the actor name in admin and customer timelines.
9. Calendar dates are Cairo calendar dates without time components. Use one `todayInCairo(now?)` helper for today, overdue, current week, and current month; weeks start Saturday via shared `WEEK_START`.
10. Define overdue once: status `scheduled` and scheduled date before Cairo today.
11. Use the shared date, kilogram, and EGP formatters. Display weights like `14.5 kg`, money like `2,800 EGP`, and identifiers in IBM Plex Mono. Package and usage values come from existing customer helpers/data.
12. No chain-of-custody, compliance, certification, or performance claims. Demo contacts use placeholder phone numbers and `name@example.com` emails.
13. Do not implement mockup state/design switchers. Implement real loading, empty, no-results, and error states; only allow `?state=loading|empty|error` forcing in development.
14. “Pickups | Manifests” is route navigation with `aria-current`: `/admin/pickups` and `/admin/pickups/manifests`. Manifests remains a “Coming next” placeholder in this phase.
15. Use existing dashboard primitives and tokens; use Radix Dialog for action dialogs and the pre-approved Radix dropdown menu for row actions. Do not add other dependencies or colors.

## Existing-code findings and conflict resolutions

- The admin dashboard already uses the shared `DashboardShell` and the required seven-item admin navigation. Other admin destinations are placeholders. The Pickups route currently renders the generic dashboard placeholder and has no detail/manifest child route.
- Shared pickup status values already match the required seven-state set. `PickupStatusHistory` currently has an actor `{id, role}` but no display name; extend the contract with `actorName` and `actorRole`, preserving the nested actor for existing consumers.
- The F2 mock currently has admin list/detail and action endpoints, but no internal-note schema, store, or endpoint. Keep internal notes in a separate admin-only store and route so customer pickup responses cannot expose them.
- Admin schedule and reschedule handlers currently apply the customer's plan weekday and weekly-limit checks. Remove those two checks for admin actions only; keep customer-side validation unchanged. Add date-only and not-before-Cairo-today validation for admin actions.
- `WEEK_START` is already Saturday (`6`) and customer formatting, usage, overage, and weekly-count helpers exist. Cairo-today and shared admin list/stat helpers do not yet exist.
- The customer `PickupCalendar` is currently coupled to customer eligibility, plan weekdays, existing pickups, and weekly limits. Extract a shared `MonthCalendar` and keep those customer rules in its existing wrapper; admin uses the same calendar with the admin date rules.
- `/api/admin/manifests` and its shared schema already exist. Completed admin demo pickups should receive manifests using the existing contract; no new manifest API or UI is introduced here.
- Customer pickup data is returned through the shared `pickupSchema`, which has no internal-note field. Keep that separation and add a regression assertion against both API payloads and customer UI.
- Existing mockups contain prohibited legacy labels and columns (containers, route/team/driver workflow, extra driver statuses, and unsupported claims). The written binding decisions above take precedence. The referenced Mark Missed dialog mockup is absent; build it from the written dialog specification.
- The F2 spec v1.2 constrains customer pickup requests to plan weekdays and weekly limits. This task explicitly grants admins the exception for schedule/reschedule; do not alter customer request behavior.

## Customers and subscriptions

These decisions apply to `/admin/customers` and `/admin/customers/:id`. The current written customer-admin task takes precedence over older HTML mockup copy.

1. Subscription management is manual and admin-only. There are no payments, invoices, receipts, billing UI, or payment simulations. Route activate/assign, extend, change-package, cancel, and expire state changes through `client/src/mocks/subscriptionActivation.ts` and its operation helpers. Only source `admin` mutates state; `payment` remains reserved.
2. Enforce the v1.2 transitions: `pending -> active|cancelled`, `active -> expired|cancelled`, `expired|cancelled -> active`, and no subscription -> active. Extend only active/expired subscriptions. Change-package keeps status and period. Invalid transitions return `INVALID_TRANSITION`; activation requires `endDate > startDate`.
3. A pending subscription's `packageId` is its requested package. Add `requestedAt` so the detail screen can show when it was requested. Preserve `Customer.createdAt` as the joined date; add optional `lastSignInAt` to the user/customer contract and update it on mock login.
4. Customer internal notes use the same reusable `InternalNotes` component as pickup notes, with a separate `CustomerNote` entity and admin-only GET/POST endpoints. Never include customer notes in `/api/me/*` responses or customer pages.
5. All usage uses `usageForPeriod` over the subscription period. Pending/no-subscription states show an em dash; expired/cancelled use their last period. Over-limit presentation uses `estimatedOverage` and the package API's overage rate.
6. Define `RENEWAL_WINDOW_DAYS = 7` once in shared constants and reuse it in the admin quick view and customer renewal action. Renewal means active with a Cairo period-end date from today through today + 7 days inclusive; suffixes use “today”, “1 day”, or “N days”. Pending activation means status `pending`.
7. Read package names, prices, included kilograms, pickups/week, weekdays, and overage rates from the plans API. Do not hardcode plan values.
8. Customer inquiries have no customer foreign key in the current contract. Match by email case-insensitively, show subject/date, and render a type chip only when the optional type is one of the known contract types (`contact`, `plan_change`, `renewal`). Link to `/admin/inquiries`.
9. Use Cairo calendar dates and the Saturday-first week convention for generated seed periods, filters, summaries, and dialogs. Seed only placeholder contact details. Keep operational copy neutral and make no compliance/performance claims.
10. Keep the existing admin shell and its seven navigation entries. Reuse the shared dashboard primitives, Radix dialog/drawer patterns, existing tokens, and existing query/API boundaries. Do not copy mockup-only status tokens or prohibited driver-flow content.

### F2 gaps and reference conflicts

- F2 has `Subscription.packageId`, so it already carries the requested package for pending requests, but it has no `requestedAt`. Its admin API supports activate, expire, and extend only; extend accepts only an explicit end timestamp. It has no change-package or cancel contract/handler, and the existing expire/extend handlers mutate records outside the activation module. Add the missing schemas, routes, typed clients/hooks, and tests, and centralize all operation logic in the module.
- `Customer.createdAt` already supplies the joined date. `User` and `Customer` have no `lastSignInAt`; add it and update both mock login records.
- F2 has only `PickupNote`, and pickup detail currently renders its notes inline; there is no reusable `InternalNotes` component or customer-note storage/endpoint. Extract the shared component and add a separate customer-note contract/store/routes.
- The inquiry schema currently has no `subject` or `type`; add optional fields without breaking existing public inquiry callers. Existing links are by email, so match case-insensitively.
- `RENEWAL_WINDOW_DAYS` is not currently shared. Add it and use it in both admin and customer renewal calculations.
- Existing seeds contain 18 facilities (six existing customer demos and twelve admin-focused demos), with three pending subscriptions and existing pickup history. Preserve existing account identities/credentials and pickup ownership; add records to reach about 42. Active demo periods currently share the first day of next month, which would make more than three facilities fall inside the seven-day view on the current date. Spread only the admin-demo period dates so the requested three-customer renewal fixture can be represented while preserving core demo accounts.
- The existing API has a per-customer subscription read but no list read. Add one admin-only customer-subscriptions endpoint for the Customers list so its 42-row projection uses a single request instead of issuing dozens of parallel requests; retain the per-customer endpoint for detail pages.
- The visual references include legacy subscription/payment terminology and contain only pending, active, expired, and no-subscription detail variants; there is no cancelled detail mockup. Follow the written requirements, omit prohibited wording, and build the cancelled variant from the shared detail layout. The reference set is under `docs/design/admin/customers/` and is intentionally ignored by Git.
