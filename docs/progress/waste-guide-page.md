# Waste Guide page section

## Done

- Added the Waste Guide page content from the provided `code.html` reference inside the existing public layout; the shared Navbar, logo, and Footer were left unchanged.
- Added six local category photos from the user, with the supplied waste stream order, responsive image panels, hover/focus affordances, and links to the existing stream detail routes.
- Connected the page to `useWasteTypes` and included loading, retryable error, and empty states.
- Used neutral descriptive copy and translated strings; omitted unsupported regulatory claims from the reference HTML.
- Matched the latest reference with a large two-column title/description intro, color accents, expandable panels, and a guidance note below the images.
- Added page rendering, image mapping, navigation target, heading, and axe accessibility coverage.
- Final quality gates passed: lint, typecheck, 93 tests, and production build.
- Updated all six captions to match the supplied design wording and reveal “Explore stream” on desktop hover or keyboard focus (always available on mobile).
- Hover expands the selected image panel, lightens its tint, and reveals the action; captions stay on one line in the desktop layout.

## In progress

- None.

## Blocked

- None.

## Approximate

- The reference artwork differs from the six supplied photographs; the supplied photos are used and cropped with `object-cover` within the panels.
- Copy intentionally uses neutral local waste-type descriptions and facility procedures instead of the reference's unverified regulatory wording.

## Next

- Review waste stream descriptions before launch and replace the stream detail placeholders when that phase is scheduled.
