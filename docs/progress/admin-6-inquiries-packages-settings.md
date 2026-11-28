# Admin 6 — Inquiries, Packages, and Settings

## Scope and design references

Implemented the final three admin screens without changing the shared admin shell. Read all ten HTML mockups in `docs/design/admin/admin6/` as layout references:

- `admin_inquiries_list_default.html`
- `admin_inquiries_handled_inquiry_drawer.html`
- `admin_inquiries_renewal_drawer.html`
- `admin_packages_default.html`
- `admin_packages_edit_drawer.html`
- `admin_packages_edit_drawer_errors.html`
- `admin_settings_default.html`
- `admin_settings_password_mismatch.html`
- `admin_settings_success_toast.html`
- `admin_settings_business_info_errors.html`

Binding decisions are appended in `docs/dashboard/admin-design-decisions.md`. The public/business information fields in the last mockup were intentionally excluded. Billing/payment, team, notification, and integration sections were not built.

## Changes

- Added `/admin/inquiries`, `/admin/packages`, `/admin/settings`, route-aware filters and drawers, accessible loading/empty/error states, English strings, focused validation, and keyboard-friendly actions.
- Added shared InquiryNote/package-edit/admin-settings contracts and pure package helpers. Added admin-only inquiry status/notes, package list/edit, settings, and account endpoints; customer settings expose only `renewalWindowDays`.
- Package visibility reuses `isActive`; popular-plan changes are atomic. Hidden packages stay attached to existing customer subscriptions. Plan edits flow through public/customer/admin package consumers.
- Account settings reuse the shared customer/admin password form. Operations settings persist the stock threshold and renewal reminder window.
- Replaced live uses of `LOW_STOCK_THRESHOLD` and `RENEWAL_WINDOW_DAYS` with settings-driven values in admin Overview/Shop/Customers and customer subscription/request flows. Constants remain defaults.
- Extended the pure contrast regression test for inquiry type, package visibility, and Popular chips.
- Added focused UI, API/MSW, and shared contract/helper tests; updated the admin QA checklist with the page/state matrix.

## Validation

- `npm run lint`: passed.
- `npm run typecheck`: passed for shared, server, and client.
- `npm test -- --maxWorkers=2`: passed; 60 test files, 506 tests.
- `npm run build`: passed. Vite reports the existing main JavaScript chunk is about 613 kB, above its 500 kB advisory threshold.
- No real-browser sweep was run, as instructed. The QA matrix distinguishes JSDOM assertions from browser measurements.
