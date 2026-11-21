# Phase 2C: Packages and Shop

## Done

- Replaced the Packages and Shop Home placeholders with sections driven by `usePackages` and `useFeaturedProducts`.
- Added three plan cards with audience labels, Saturday-first illustrative weekday dots, included monthly weight, localized EGP pricing, and the popular-plan treatment.
- Added three product cards with category artwork, waste-type dots, localized pricing, stock-aware add-to-cart feedback, and polite live announcements.
- Added loading skeletons, retryable error states, and empty states for both data sections.
- Added English strings and claim keys, and listed the supplies certification, ministry compliance, and delivery-time claims in `docs/CONTENT_TODO.md` for verification before launch.
- Added section tests for plan data, prices, day dots, retry behavior, cart count/feedback, stock handling, and axe accessibility.
- Captured and inspected the sections at 360, 768, 1280, and 1920 px; no horizontal overflow was measured.

## In progress

- None.

## Blocked

- None.

## Approximate

- Product photos from the design export were not present under `client/public/products/`, so the Shop cards use category SVG illustrations as specified by the prompt.
- The optional `docs/design/home-v2.png` reference is absent; the Added state uses the primary design's dark teal/signal treatment.

## Next

- Verify the listed claims and provide the approved product WebP images before launch if available.
