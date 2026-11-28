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
14. “Pickups | Manifests” is route navigation with `aria-current`: `/admin/pickups` and `/admin/pickups/manifests`. The manifest list and manifest detail modal are implemented; do not describe them as placeholders.
15. Use existing dashboard primitives and tokens; use Radix Dialog for action dialogs and the pre-approved Radix dropdown menu for row actions. Do not add other dependencies or colors.

## Existing-code findings and conflict resolutions

- The admin dashboard uses the shared `DashboardShell` and the required seven-item admin navigation. Customers and subscriptions, pickups, collection, manifests, and their detail/action flows are implemented; Shop, Packages, Inquiries, and Settings remain placeholders.
- Shared pickup status values already match the required seven-state set. `PickupStatusHistory` currently has an actor `{id, role}` but no display name; extend the contract with `actorName` and `actorRole`, preserving the nested actor for existing consumers.
- The F2 mock currently has admin list/detail and action endpoints, but no internal-note schema, store, or endpoint. Keep internal notes in a separate admin-only store and route so customer pickup responses cannot expose them.
- Admin schedule and reschedule handlers currently apply the customer's plan weekday and weekly-limit checks. Remove those two checks for admin actions only; keep customer-side validation unchanged. Add date-only and not-before-Cairo-today validation for admin actions.
- `WEEK_START` is already Saturday (`6`) and customer formatting, usage, overage, and weekly-count helpers exist. Cairo-today and shared admin list/stat helpers do not yet exist.
- The customer `PickupCalendar` is currently coupled to customer eligibility, plan weekdays, existing pickups, and weekly limits. Extract a shared `MonthCalendar` and keep those customer rules in its existing wrapper; admin uses the same calendar with the admin date rules.
- `/api/admin/manifests`, its shared schema, manifest list, and route modal already exist. Completed demo pickups use the existing contract; no new manifest API or UI is introduced here.
- Customer pickup data is returned through the shared `pickupSchema`, which has no internal-note field. Keep that separation and add a regression assertion against both API payloads and customer UI.
- Existing mockups contain prohibited legacy labels and columns (containers, route/team/driver workflow, extra driver statuses, and unsupported claims). The written binding decisions above take precedence. The Mark Missed action is implemented using the shared dialog patterns.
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

## Admin overview

The admin Overview is a daily operational work queue. The design references are visual guidance; these rules supersede mockup copy and mock-only data.

1. No analytics, charts, revenue, payment, driver, fleet, or route widgets. Do not add a driver concept or field. Collection attribution uses `collectedBy` and is shown only when present.
2. Display identifiers as `PU-YYYY-NNNN`, `ORD-YYYY-NNNN`, and `MW-YYYY-NNNNNN`; render identifiers in IBM Plex Mono. The existing order `code` remains a separate verification identifier.
3. Inquiry type chips are shown only for the shared known types (`contact`, `plan_change`, `renewal`). Inquiry seed messages stay neutral and avoid time-of-day requests, color-named products, container sizes, and unsupported claims.
4. All overview dates use Cairo calendar days and `todayInCairo(now)`. The week begins Saturday using shared `WEEK_START` and shows the seven-day week containing today. Every date-dependent test injects `now` rather than relying on the current clock.
5. `buildAdminOverview(data, now, settings)` in shared code is the single pure projection for the page. `settings` defaults to shared `LOW_STOCK_THRESHOLD` and `RENEWAL_WINDOW_DAYS`; the client only renders its response. The admin-only mock endpoint calls this builder; unauthenticated access is 401 and customer access is 403.
6. Counts: `pickupsToday` includes only scheduled, collected, or completed pickups dated today; `collectedToday` is collected/completed and `leftToday` is scheduled. Requested, cancelled, and missed pickups do not count. `awaitingConfirmation` counts all requested pickups. Active and pending subscription counts use their matching statuses. `lowStock` includes visible products with stock at or below the configurable threshold; `outOfStock` is also exposed. `renewalsDue` uses the configurable inclusive renewal window.
7. The week strip has seven Saturday-to-Friday entries; each counts scheduled, collected, and completed pickups on that date. Requested, cancelled, and missed are excluded.
8. Each queue returns at most five rows plus its full total: requested pickups oldest request first; pending subscriptions oldest request first; new inquiries newest first with a 140-character message excerpt; placed shop orders oldest first. `quietDay` is true only when all four queue totals are zero.
9. Recent activity is the newest eight admin-originated events: pickup confirmation, collection (actual kg and manifest number), missed, cancellation, reschedule; order confirmation, delivery, cancellation; subscription events; and handled inquiries. Customer-originated history is excluded. Subscription lifecycle events are recorded by `subscriptionActivation.ts`; handled inquiries store `handledAt` and `handledByName`; order histories carry `actorName`.
10. Queue rows and count cards link to the existing filtered list routes. Exact pickup day filtering uses `on=YYYY-MM-DD`; invalid dates are ignored. The filter is preserved by pickup-list URL synchronization.
11. Reuse the existing Confirm date, Create pickup, and Activate plan dialogs. After a successful in-place operation, invalidate the overview, affected lists, and customer data and show the usual toast. Inquiry and shop-order links may still lead to placeholders.
12. Demo data is based on `todayInCairo()` and keeps existing demo identities and the 42-customer set. The busy scenario targets five pickups today, eight requested pickups, three pending subscriptions, four new inquiries, four placed orders, and two low-stock products. The DEV-only quiet scenario is a pure transformation of busy data, not a separately authored seed. Reset restores the busy seed.
13. The page has real loading/error states and DEV-only `?state=loading|error` forcing; no mockup state switcher, polling, or notifications. Refresh is an explicit button, and the query refetches on window focus.
14. Responsive work stays within the shared dashboard layout. The week strip scrolls internally on narrow screens; cards stack below `md`. Status/attention is communicated with text as well as color, and links/buttons have descriptive accessible names.

### Overview implementation notes

- The reference files available for this phase are `overviewdefault (2).html`, `overviewquiet (2).html`, `overviewloading.html`, and `overviewerror (1).html` in the intentionally ignored `docs/design/admin/overview/` folder. No separate mobile mockup was present.
- Existing list routes were checked before linking: customer quick views use `status=active` and `pill=pending`; pickup filters use `tab` and `date`. No new customer filter was introduced.
- The F2 order contract keeps a distinct `code` field (`OR-YYYY-NNNNNN`) in addition to its display `number` (`ORD-YYYY-NNNN`); the overview renders the display number.
- The quiet scenario appends admin-originated status history and subscription lifecycle events to cloned records. It does not mutate the live mock database.

## Admin shop

1. `/admin/shop` manages Products; `/admin/shop/orders` manages Orders; `/admin/shop/orders/:id` is the real order detail. The existing shell and public Shop UI stay unchanged. Product and order tabs are links; the Orders badge counts placed orders.
2. Use the real catalog in `client/src/content/products.ts`, keeping IDs/SKUs and neutral copy. `Product.isActive` is the existing visibility field (the brief's `visible`); retain it rather than introducing a competing field. Public GET already filters it, while admin GET includes hidden items.
3. Shared `isLowStock(product, threshold = LOW_STOCK_THRESHOLD)` and `isOutOfStock(product, threshold = LOW_STOCK_THRESHOLD)` apply only to visible products. Low includes zero; zero is labeled Out of stock, hidden products Hidden. Overview uses the same helpers.
4. A pure `transitionOrder(order, action, actor)` owns confirm (placed), deliver (confirmed), and cancel (placed/confirmed). Explicit POST action endpoints and the retained compatibility PATCH use it. Cancellation restores surviving catalog items atomically; deleted items retain their immutable order snapshots and cannot reappear in the catalog.
5. Order items already contain name, SKU and integer-piaster price snapshots. Add optional delivery `notes` (300 characters). Address/city fall back to the customer profile. Action notes are customer-visible; no notifications or payment language.
6. Money is formatted with existing EGP helpers, dates in Cairo, weeks Saturday-first. Identifiers are monospace. Orders default to placed, date range All time; filters and pagination are URL-driven with invalid values ignored.
7. SKU is unique and create-only, uppercase letters/digits/hyphen, 3–24 characters. Product writes validate price > 0, integer stock 0–100000, description <= 200, and at least one waste stream. Categories shown are Containers, Bags, Labels, Safety & Cleaning; legacy cleaning/tools values remain compatible with the public contract.
8. Mock uploads accept JPEG/PNG/WebP up to 500 KB, are stored only in memory as data URLs, and warn above 120 KB or away from 4:3. Keep existing local image paths (the real catalog currently uses JPG, despite the brief's WebP example). Reuse the public illustrated fallback. No remote image imports or token changes.
9. Add/edit drawer uses shared primitives, focused validation summary, immutable SKU on edit, unsaved-change confirmation, and explicit deletion confirmation. All pending actions disable controls. Product/order mutations invalidate admin overview, lists, public catalog and customer orders.
10. Seeds preserve the existing customer accounts and their order fixtures; add admin-focused orders to reach 17 (6 placed, 3 confirmed, 6 delivered, 2 cancelled). Use Cairo-relative dates, one hidden product, two positive low-stock products and one out-of-stock product.
11. Real loading/empty/no-results/error states and DEV-only state forcing replace all mockup review controls. Responsive tables become mobile cards; dialogs/drawers restore focus.

### Shop reference conflicts

- The user supplied `docs/design/admin/orders/`, superseding the attachment's `admin/shop/` path. Read all 20 HTML references with embedded data URIs stripped. No confirmed/cancelled detail or separate product-mobile reference exists; use the same shared layouts.
- Reference names, color/material claims, notification promises, extra navigation groups, and Last 30 days default are sample content only and are superseded above.
- The customer order timeline omitted history notes; expose the existing customer-visible note there to fulfill the cross-dashboard requirement, without altering its layout or ordering behavior.
- Public cart stock reservation/checkout remains deferred. The admin work only updates the shared catalog and stock at order placement/cancellation.

## Inquiries, packages, settings

1. Keep the seven-item admin shell and existing visual system. Implement only `/admin/inquiries`, `/admin/packages`, and `/admin/settings`; all new APIs are admin-only (401 anonymous, 403 customer), with no business contact information, billing, payments, notifications, email sending, teams, or extra navigation.
2. Inquiry list filters and drawer selection live in the URL (`tab`, `type`, `q`, `page`, and `id`); Overview's existing `id` query links open the drawer. Inquiry messages remain plain text. Notes use a separate `InquiryNote` entity and are never added to customer-facing payloads. Status mutations invalidate the overview and customer details.
3. Package visibility uses the existing `isActive` field. Edit exactly the existing plans; preserve customer subscriptions, use the existing batch subscription data, and apply changes consistently to public/customer/admin consumers. Popular is unique. Pickup days are Saturday-first and must match pickups per week.
4. Admin settings consist only of account and operations. Keep email read-only and reuse the shared change-password flow. Settings are one mock row; customers receive only `renewalWindowDays`. Keep existing stock and renewal constants as defaults, but source live behavior from settings.
5. Use Cairo calendar dates, existing dashboard primitives, shared Zod contracts, existing tokens, and English strings from `en.ts`. Treat mockups as visual references only; these written decisions prohibit their Business information section and any payment/compliance claims.
