# Phase 2B: Home hero

## Done

- Replaced the empty Home hero with a full-screen, responsive hero using the requested i18n copy and a single page `<h1>`.
- Added the three glass scroll controls, reduced-motion instant scrolling, sticky-target offsets, scroll hint, and CSS hazard stripe.
- Added eager poster loading, muted WebM/MP4 video sources, data-saver and reduced-motion handling, and ink-gradient fallback when poster/video media is unavailable.
- Connected the Home route's `handle.hero` to a fixed transparent-to-solid navbar transition. Confirmed the navbar is transparent at 0px and solid at 81px with no size change.
- Replaced public/customer navbar variants with one shared Navbar and the common Dashboard, Packages, Shop, Waste Guide, About, Contact link order. It derives the hero state from the route handle and keeps the 80px transition.
- Added role-based Dashboard paths, a development-only fake user hook, guest cart count, and guest-only Login/Get Started controls. The desktop action slot and mobile drawer structure remain reserved across auth states; account menus and the notification bell were removed from the Navbar.
- Updated public and customer Navbar callers and the styleguide. Left driver/admin dashboard layout structures unchanged.
- Added Navbar coverage for link order, role paths, guest controls, cart count, mobile drawer, scroll behavior, the development auth stub, and vitest-axe.
- Added the opt-in floating AI launcher (`VITE_FEATURE_AI=true`) and hid it while the footer is visible.
- Added verification notes for both hero claims and documented the requested video/poster files in `docs/CONTENT_TODO.md`.
- Verified page width at 360, 768, 1280, and 1920px in headless Chrome. The document and body have no horizontal overflow at any requested width.
- Adjusted the navbar and footer breakpoints found during viewport review so tablet and mobile layouts fit.

## In progress

- None.

## Blocked

- None.

## Approximate

- The repository has no approved hero video or poster yet, so the visible background currently uses the dark ink gradient. Add `/media/hero.webm`, `/media/hero.mp4`, and `/media/hero-poster.jpg` to match the photographic backdrop in `docs/design/home.png`.
- `docs/design/home-v2.png` is not present; the launcher styling follows the robot button treatment visible in `docs/design/home.png`.

## Verification

- `npm run lint` — passed.
- `npm run typecheck` — passed.
- `npm test` — passed (11 files, 45 tests), including vitest-axe.
- `npm run build` — passed; largest client JavaScript asset is 421.23 kB (134.28 kB gzip).
- Headless Chrome viewport checks — passed at 360, 768, 1280, and 1920px; no horizontal overflow.

## Next

- Provide approved muted hero video and poster assets. Continue with the next Home phase after those assets are available if visual comparison of the background is needed.
