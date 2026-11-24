# Customer dashboard design decisions

## Binding decisions

1. NO driver anywhere: remove "Fleet unit", "Assigned route", "Cairo-04". Show "Collected by <driverName>" only when the optional free-text driverName exists.
2. NO payments/invoices: no "Billing cycle", "invoice", "Total paid", "Renew/Upgrade" buttons. Use "Subscription period", "Order details", "Total". Plan change and renewal are REQUESTS: for an active/expired customer they send POST /api/inquiries with a prefilled subject/message (e.g. "Plan change request: Premium") and confirm with a toast; the admin handles it manually. Choosing a plan when there is no active subscription uses POST /api/me/subscription (creates `pending`).
3. NO unverified claims: remove "EEAA compliant", "calibrated scale", "Autoclave treatment", "compliance team verifying your facility license", "License #...", "Verified" badges, "Signed" wording (say "Issued"/"verifiable"). Neutral copy only ("Our team will review and activate your plan."). Add any borderline string to docs/CONTENT_TODO.md (note that the public site copy still says "signed digital manifest").
4. NO time windows, NO containers column, NO color-named products ("red/yellow bags", "Autoclave labels"): use real catalog names.
5. A new pickup request is status `requested` (never "Scheduled"): the admin confirms. Success copy: "Pickup requested. We will confirm your date shortly."
6. All plan data (price, included kg, pickups/week, overage rate, pickup weekdays) comes from the plans API/content, never hardcoded. Overage rates in the mockup (30/25/20) are NOT authoritative. Pickup day dots reuse the Packages component and are Saturday-first. WEEK_START comes from the shared constant.
7. Identifiers: pickups are displayed as PU-YYYY-NNNN, manifests as MW-YYYY-NNNNNN, orders as ORD-YYYY-NNNN, all in IBM Plex Mono. If the F2 contract lacks a display number for pickups/orders, add `number` to the shared schema, mock db and tests (report it).
8. Dates: "21 Nov 2026" style via one shared formatter (en-GB, no commas), kg via one formatter ("14.5 kg"), money via the existing EGP formatter.
9. Mockup review tabs (Form/Error/Success, List/Detail/Empty, Active/No Plan/Pending) are design tools: do not build them. Build the real states, and in DEV only allow forcing them with ?state=loading|empty|error (and ?sub=none|pending|active|expired|cancelled for subscription variants).
10. "Download PDF" renders disabled with the caption "PDF export coming soon". "Verify" links to /verify/<code> (route may still be a placeholder).
11. Every status is a pill with dot AND text (never color alone). Waste streams use a small colored dot (existing waste tokens) plus text.
12. Tables are real tables at md+ and stacked cards below md. 44px touch targets on mobile. No horizontal page scroll at 360px.

## Conflicts discovered in the existing contracts and visual references

- The eight HTML references contain legacy claims and labels that these decisions prohibit, including "Fleet unit", "Cairo-04", route assignment, time windows, container quantities/columns, color-named supplies, mockup-only overage prices, "License #...", "Verified", "Signed", "EEAA compliant", "calibrated scale", "Autoclave treatment", billing-cycle wording, invoices, and payment totals. The customer screens will omit those strings and use API-backed catalog values.
- The references include additional About and Contact navigation groups and a branded avatar card. The existing shared dashboard shell and this task explicitly keep those out; only its customer topbar label will show the facility name.
- The shared F2 pickup contract has no display `number`; orders expose only the legacy `code` (`OR-YYYY-NNNNNN`). The mock package id is currently its `code`, while `PackageDTO` exposes only `code`. Add display numbers for pickups and orders while retaining the existing order `code` for API compatibility, and use plan `code` as `packageId` in the subscription request.
- No reusable Tooltip wrapper exists in the UI components or dependencies. The disabled pickup action will keep a visible caption and use a local accessible tooltip treatment without adding a dependency.
- The F2 API is implemented in `client/src/mocks`; the `server` package has no parallel mock-data routes. The spec v1.2 file is present as a delta, but the referenced v1.1 spec file is absent from this checkout.
- The general policy says expired-customer plan changes go through an inquiry, while the detailed Subscription screen says tier selection for expired subscriptions creates a pending subscription. Treat selecting a tier from the expired state as a new subscription request (`POST /api/me/subscription`); reserve inquiries for changing an active plan and for renewal requests.

## User-directed layout update

The user later asked to follow the customer mockup's grouped sidebar structure while retaining the existing MedWaste logo and wordmark: 264px expanded, 72px icon-only collapsed, About and Contact links, and a customer account card with Sign out at the bottom. This supersedes the original shell-preservation and no-About/Contact notes above. The duplicated facility label beside the topbar account control is removed; the facility appears in the sidebar account card. Redundant in-page Overview and Subscription headings are removed while the shell title remains the page's single h1.

The user explicitly deferred checkout to a later phase. F2 plan requests remain `pending` until manually activated by an admin; active plan changes and renewals remain inquiries. The mock API routes both admin activation and extension through `activateSubscription(subscriptionId, source, period)` in `client/src/mocks/subscriptionActivation.ts`. Only `source: 'admin'` is implemented; `source: 'payment'` is reserved for the future checkout integration and does not mutate the subscription. No payment UI or simulation is included.

The user also asked that either the dashboard logo or the wordmark return to the public homepage. Both expanded and collapsed desktop branding, as well as the mobile drawer brand, link to `/`.
