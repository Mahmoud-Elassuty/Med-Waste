# Admin 3: Customers and subscriptions

## Audit

- Branch: `admin-3-customers`; working tree was clean before this task.
- `client/src/lib/routes/dashboard.ts` already includes `/admin/customers` in the seven-item admin nav. The route currently falls through to the generic dashboard placeholder; no customer detail route or page exists.
- Admin route composition is in `client/src/routes/router.tsx` and `client/src/routes/dashboardRoutes.tsx`; the shared dashboard shell and admin nav remain unchanged.
- F2 already exposes admin customer list/detail/profile patch and per-customer subscription reads. Pickup, order, inquiry, plan, and shared dashboard primitives are available for aggregation.
- There is no root or nested `AGENTS.md` in this checkout. The task's three-attempt/about-30-minute stuck protocol remains in effect.

## Visual references found

All 19 reference files were found in the user-specified, Git-ignored `docs/design/admin/customers/` directory and read as layout/hierarchy references:

- `customersdefault.html`, `customersrenewing.html`, `customersmobile.html`
- `customersloading.html`, `customersempty.html`, `customersnoresults.html`, `customerserror.html`
- `customerdetailactive.html`, `customerdetailpending.html`, `customerdetailexpired.html`, `customerdetailnone.html`
- `activateplandialog.html`, `reactivatedialog.html`, `extendperioddialog.html`, `changepackagedialog.html`, `cancelsubscriptiondialog.html`
- `editdetailsdrawer.html`, `editdetailserrordrawer.html`, `subscriptionsuccesstoast.html`

There is no cancelled-subscription detail mockup; that state will use the active shared detail layout. The mockups' unsupported payment language and legacy claims will not be carried into the app.

## Decisions and implementation

See the appended **Customers and subscriptions** section in `docs/dashboard/admin-design-decisions.md`. It records the contract gaps and mockup conflicts before implementation.

Implemented `/admin/customers` and `/admin/customers/:id` using the existing dashboard shell and shared dashboard primitives. The customer list projects all 42 facilities into searchable, filterable, URL-synced rows, status/package filters, pending and renewal quick views, 10-row pagination, responsive cards, real table semantics, loading/empty/no-results/error states, and a filtered CSV export with UTF-8 BOM and formula-injection protection. The detail page contains facility history, pickups, orders, email-matched inquiries, usage/overage, the subscription action matrix, and reusable private notes. The edit drawer and Radix subscription dialogs use shared schemas, plan API data, validation/error summaries, pending states, and success toasts.

Subscription changes now pass through `client/src/mocks/subscriptionActivation.ts`; the module implements admin activation/assignment, extension, package change, cancellation, and expiration while rejecting invalid transitions. Customer plan requests remain pending. Payment-source activation remains reserved for a later phase; there is no payment UI. Customer-side renewal timing now uses the same shared seven-day constant and Cairo calendar helper.

The mock database preserves the existing demo identities and credentials, adds 24 admin-focused customers to reach 42, and includes the requested pending, renewal, expired, cancelled, no-subscription, over-limit, pickup, inquiry, and private-note examples. Existing customer subscription dates were adjusted to avoid adding unintended renewal fixtures; the three requested renewal examples are due today, in three days, and in seven days. Customer inquiries are matched by email case-insensitively because the existing contract has no customer foreign key.

Shared schema additions cover `lastSignInAt`, `requestedAt`, `cancelReason`, inquiry subject/type, customer notes, and admin subscription operations. New typed clients and React Query hooks call admin-only mock endpoints. The list uses one batch subscription read rather than a request per facility; detail retains its per-customer read. Customer notes remain separate from customer-facing response payloads. `InternalNotes` is now shared with pickup detail.

Created `client/src/lib/date.ts` and `client/src/lib/calendar.ts` helpers to make Cairo date behavior consistent, including month-end-safe period extension. Added unit, MSW, and Testing Library/axe coverage for row projection, renewal boundaries, CSV safety, list filters and states, detail variants/action matrix, dialogs, edit validation, subscription transitions, notes privacy, and customer-side effects. Added the customer screen/state/viewport matrix to `docs/dashboard/admin-qa-checklist.md`.

The cancelled detail view reuses the active detail layout because no cancelled-state mockup exists. Unsupported mockup payment language, extra status colors, and legacy claims were not carried into the implementation. JSDOM viewport checks cannot replace the requested real-browser visual and focus-order inspection.

## CONTENT_TODO

No new `docs/CONTENT_TODO.md` entries were needed. The new UI uses neutral operational copy and the existing placeholder contact data policy.

## Verification

- `npm run lint`: passed.
- `npm run typecheck`: passed for shared, server, and client.
- `npm run build`: passed. Vite reports a large-chunk advisory for the 586 kB bundle; build completed successfully.
- `npm test -- --maxWorkers=2 --reporter=dot --silent`: passed, 355 tests across 49 files. The initial full run exposed stale fixture assumptions and a pickup drawer waiting on individual subscription reads; those were corrected and covered by reruns.
- `git diff --check`: passed; only Git's Windows LF-to-CRLF notices were reported.
