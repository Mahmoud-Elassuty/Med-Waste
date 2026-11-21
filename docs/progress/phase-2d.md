# Phase 2D: Waste Guide and Partners

## Done

- Replaced the Home Waste Guide placeholder with a lazy-loaded section backed by `useWasteTypes` and the six local waste streams.
- Added the scroll-pinned card stack for wide, tall viewports with native scrolling, spring-smoothed continuous transforms, progress/counter, keyboard and button navigation, and a debounced polite announcement.
- Added the animated vertical list for narrow or short viewports and the plain list for reduced-motion preferences. Loading, error/retry, and empty states are covered.
- Kept non-front cards hidden and inert, added focusable card links and accessible risk chips, including the design’s “Special handling” chip for chemical waste.
- Made `PartnersSection` render only approved entries and return no markup when the approved list is empty. Added partner rendering tests.
- Added English strings, a JSDOM `IntersectionObserver` stub for Motion, card-motion and layout tests, and lazy-section waits to the Hero/router tests.
- Confirmed no horizontal overflow at 360, 768, 1280, or 1920 px.
- Headless Chrome steady-scroll sample: average 16.66 ms/frame, p95 16.8 ms, 0 frames above 32 ms across 181 frames. A fast jump to the end settled on card 6 after the spring caught up.
- Quality gates pass: lint, typecheck, 62 tests, and production build.
- Production chunks: entry `index-DisR7fI_.js` 424.72 kB (135.43 kB gzip); lazy `WasteGuideSection-C88YTC70.js` 165.05 kB (56.21 kB gzip). The animation module is outside the initial entry; no chunk exceeds 500 kB.

## In progress

- None.

## Blocked

- None.

## Approximate

- `docs/design/home-v2.png` is absent, so the counter uses the primary `home.png` treatment.
- The approved partner list is empty, so the Partners section is intentionally omitted until approved partner details are provided.
- Card descriptions use the existing neutral local content rather than the operationally specific wording in the visual references.
- Smoothness figures are from headless Chrome and are a rough guide, as requested.

## Next

- Review the neutral waste-stream content before launch and add partner entries only after their names/logos and endorsement are approved.
