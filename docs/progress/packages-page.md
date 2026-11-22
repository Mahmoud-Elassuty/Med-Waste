# Packages page

## Done

- Added the `/packages` body with query-backed plan data, three subscription cards, a Saturday-first current-month pickup calendar, expected-weight slider, cost estimate, custom-plan CTA, three-step strip, and feature-flagged assistant link.
- Added a shared `PackagePlanCard` with compact Home and full detail variants. Both surfaces now share the same audience/popular treatment, pickup-weekday data, tokens, and card hover behavior.
- Centralized the Saturday-first illustrative pickup schedule so the Home cards, detail cards, and calendar preview stay consistent when API data omits optional weekdays.
- Added the supplied lab photo as the background for the Packages custom-plan CTA only; Home keeps its existing CTA treatment.
- Added a consistent left-aligned `Breadcrumbs` component. The duplicate `PACKAGES` eyebrow was removed; the Home / Packages breadcrumb remains.
- Added subtle lift and shadow feedback to enabled buttons, with reduced-motion handling.
- Added the package-manifest claim to `docs/CONTENT_TODO.md` for verification before launch.
- Added pricing/calendar unit tests and page tests for plan selection, Home deep links, retry/loading/empty/error states, and axe accessibility.
- Captured the page at 360, 768, 1024, 1280, and 1536 px and the Home package cards at 360 and 1280 px in `.scratch/packages/`; measured no horizontal overflow at any width. Those captures predate the final photo-only CTA change.
- Final gates passed after the supplied photo CTA change: `npm run lint`, `npm run typecheck`, `npm test` (20 files / 91 tests), and `npm run build`.

## In progress

- None.

## Blocked

- None.

## Approximate

- The Packages custom-plan band uses the supplied photo in an inset image card; the Home CTA keeps its original ink background and watermark.
- The design state pill, mockup navbar/footer, and floating assistant illustration are omitted as specified; the assistant link is controlled by the existing feature flag.
- Breadcrumb alignment follows the requested left-aligned standard, while the reference image centers it.
- The full plan-card layout stays intentionally taller than the compact Home variant because the page includes overage, pickup counts, feature list, and a dedicated subscribe action.

## Next

- Verify the signed-manifest claim in `client/src/lib/i18n/en.ts` before launch.
- Reuse `PackagePlanCard` for future package-selection surfaces and `Breadcrumbs` for page headers that need a trail.
