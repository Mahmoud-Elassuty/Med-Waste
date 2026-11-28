# Customer 3: Orders and Settings

## Scope and routes

Implemented the customer dashboard routes `/app/orders`, `/app/orders/:id`, and `/app/settings` on the existing customer shell. The existing shell, public navigation, footer, logo, and home hero remain unchanged.

Orders includes the requested open-order, latest-delivery, and current-month value cards; newest-first pagination at eight rows; responsive table/cards; and an in-shell missing-order state. Details use stored item price snapshots, the status-history timeline, order total, and profile address/city when an order has no saved destination. There is no order cancellation or invoice action.

Settings includes the facility summary and plan link, editable profile fields saved with `PATCH /api/me/profile`, field-level errors and a focused error summary, and a mock password change form with visibility controls. Email remains editable because the existing profile PATCH contract accepts it.

The dashboard title lookup now maps `/app/orders/:id` to Orders, keeping the topbar title and selected Orders navigation link correct on detail pages. The three Orders stat headings use level two so they follow the shell's page heading without skipping a heading level.

## F2 contract addition

- Added shared `changePasswordSchema`, `ChangePasswordInput`, `changePasswordResponseSchema`, and `INVALID_CREDENTIALS` error code.
- Added typed client `changePassword()` and `useChangePassword()`.
- Added mock-only `POST /api/auth/change-password`: it requires a signed-in user, validates the shared schema, checks the current in-memory demo password, returns `INVALID_CREDENTIALS` with HTTP 401 on mismatch, and replaces the mock credential on success. A source comment explicitly marks this as mock-only plaintext behavior. The client does not treat this endpoint's invalid-current-password 401 as session expiry.
- Made order `shippingAddress` and `city` nullable in the shared response schema so legacy orders without a saved address can use the customer profile fallback requested for detail view. New order creation validation is unchanged.

Plan selection continues to create a `pending` request under the existing F2 contract. No checkout or payment simulation was added.

## Accessibility and consistency sweep

- Added Orders and Settings screens with copy in `en.ts`, shared PageHeader/cards/badges/table/timeline components, loading/empty/error states, and DEV-only `?state=` overrides.
- Added `axe` checks for customer pages' forced loading, empty, and error states at 360px and 1280px. Orders and Settings successful states also run at 360, 390, 768, 1024, 1280, and 1536px. The detailed coverage matrix is in [customer-qa-checklist.md](../dashboard/customer-qa-checklist.md).
- Added a Testing Library + MSW journey: a customer without a subscription makes a pending plan request; an active customer requests a pickup, opens its detail, and cancels it. The test uses MemoryRouter and stubs only `useBlocker`, whose dirty-form navigation behavior is covered by its own request-form tests.
- Renamed the internal `pickupVerifiedWeight` key to `pickupRecordedWeight`; the user-facing label was already “Recorded weight.” Removed the unused “Billing” navigation string. `/app/billing` remains only as a compatibility redirect to `/app/subscription`.
- Search found no prohibited driver/fleet, invoice/paid, license/compliance, signed, or color-named-product copy in customer dashboard screens. Remaining search hits are test assertions that explicitly ensure prohibited copy is absent, the compatibility redirect, or public-site copy outside the customer dashboard. The public certified/compliant/signed-manifest claims are already listed in `docs/CONTENT_TODO.md`.
- The current shared `phoneSchema` is a generic trimmed 5–32 character rule and has no Egyptian-specific format or message. The Settings form reuses it as requested and does not invent another validation rule.
- Reorder is omitted: cart contents can be changed through the shared store, but opening the cart drawer is controlled locally inside the public layout, so there is no existing single action that can add the historical items and open the drawer together.
- JSDOM does not render Tailwind layout, so viewport tests do not certify real-browser horizontal overflow. A real-browser visual/focus pass at the six widths remains in the QA checklist.

## Files created

- `client/src/pages/dashboard/customer/OrdersPage.tsx`
- `client/src/pages/dashboard/customer/OrdersPage.test.tsx`
- `client/src/pages/dashboard/customer/SettingsPage.tsx`
- `client/src/pages/dashboard/customer/SettingsPage.test.tsx`
- `client/src/pages/dashboard/customer/customerJourney.test.tsx`
- `shared/src/__tests__/changePassword.test.ts`
- `docs/dashboard/customer-qa-checklist.md`
- `docs/progress/customer-3-orders-settings.md`

## Files changed

- Customer routing and shell: `client/src/routes/router.tsx`, `client/src/routes/dashboardRoutes.tsx`, `client/src/lib/routes/dashboard.ts`, `client/src/layouts/DashboardShell.test.tsx`, `client/src/__tests__/router.test.tsx`.
- Shared components, API, and mock behavior: `client/src/components/dashboard/Timeline.tsx`, `client/src/hooks/useCustomerData.ts`, `client/src/lib/api.ts`, `client/src/mocks/handlers.ts`, `client/src/mocks/api.test.ts`, `shared/src/constants/index.ts`, `shared/src/schemas/domain.ts`.
- Customer copy and sweep tests: `client/src/lib/i18n/en.ts`, `client/src/pages/dashboard/customer/PickupDetailPage.tsx`, `OverviewPage.test.tsx`, `PickupsPage.test.tsx`, `PickupDetailPage.test.tsx`, `RequestPickupPage.test.tsx`, and `SubscriptionPage.test.tsx`.

No entries were added to `docs/CONTENT_TODO.md`; the already tracked public claims remain outside this task's customer dashboard scope.

## Verification

- `npm run lint`: passed.
- `npm run typecheck`: passed for shared, server, and client.
- `npm test -- --testTimeout=15000`: passed, 43 test files and 276 tests. The timeout override accommodates the axe-heavy suite under concurrent execution. Axe emitted a non-failing preload-assets timeout warning in the existing Home SEO test; no tests failed.
- `npm run build`: passed. Vite reported its existing >500 kB main-chunk advisory; output was produced successfully.
