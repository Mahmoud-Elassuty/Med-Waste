# Public Contact, About, and Manifest Verification

## Delivered

- Replaced the Contact, About, and manifest verification placeholders with public pages using the shared public layout.
- Contact submissions use the existing inquiry API and shared schemas. The mock handler limits each client to five submissions per ten minutes; a filled honeypot never calls the API. Authenticated customers get their profile details prefilled.
- Manifest lookup normalizes codes, supports direct links, returns only display-safe fields, and marks lookup pages `noindex, nofollow`.
- Added the supplied corridor photo to About, a neutral team grid, and Mahmoud Hassan's supplied portrait as the team-lead image. Remaining team portraits stay neutral pending approved photos.
- Tightened the Contact layout for desktop, made its form labels readable on the dark panel, separated the right-panel background from the footer, added gentle reduced-motion-aware tile hover, and made the selected topic visibly legible.
- Replaced the Checkout placeholder with a customer-only demo order flow using the existing mock order endpoint. It creates a `placed` order without payment data, clears the cart, and opens the order detail. Plan requests remain pending under the F2 contract; payment integration is a later backend connection point.
- Updated the public Navbar to center its desktop links and show the signed-in customer facility (or Admin) with Settings and Sign out. Guest Login/Get Started actions remain available.
- Restyled Login and Register with a light mist background, compact cards, concise copy, and subtle hover/focus treatment.
- Follow-up polish: the public Navbar compacts on scroll and the brand mark responds to hover; public sections now reveal from alternating sides and CTAs fade with scroll, while reduced-motion preferences are respected. The public shell owns these effects, so customer/admin dashboards are excluded.
- Refined the hero with a moving gradient title, three icon-led actions, and a bouncing scroll dot; removed the platform-in-Egypt kicker. The waste guide header is tighter and its footer notes are removed.
- Package cards now stay level and centered, with a soft hover sheen. Footer sizing and icon tiles are more compact with subtle hover motion.
- Added shared-cart opening after product additions from the public catalog/detail/home/guide, made checkout close the drawer, and added product thumbnails to the checkout summary.

## Content requiring approval

- Contact phone, email, address, hours, social destinations, response-time copy, About claims, remaining team names, and team portraits remain listed in `docs/CONTENT_TODO.md`.
- The corridor image remains lazy-loaded. Its source/credit and any future optimized derivative should be confirmed before launch.

## Validation

- Focused public-page, Navbar, and mock API tests: passed (70 tests across 7 files).
- `npm run lint`: passed.
- `npm run typecheck`: passed for shared, server, and client.
- `npm test -- --maxWorkers=2`: passed (64 files, 523 tests).
- `npm run build`: passed. Vite emitted its existing large-chunk advisory for the 623 kB main bundle; output was generated successfully.
- Follow-up validation: `npm run lint`, `npm run typecheck`, and `npm run build` passed. Tests were not rerun for the visual/cart follow-up.

## Follow-up: subscription checkout and motion

- New plan selections now open `/checkout?plan=...`. The checkout confirms a demo payment, then submits the existing F2 subscription request as `pending`; it does not activate subscriptions. The admin team remains responsible for manual activation, with the UI communicating the requested 24-hour turnaround. Plan changes and renewals continue to create inquiries.
- The demo payment step collects no card data and charges no money. The existing `activateSubscription(subscriptionId, source)` admin-only activation handler remains the future integration boundary.
- Clipped horizontal overflow at the public shell to contain the alternating section entrance transforms. Increased the observer lead-in and shortened section/CTA and hero timing so actions appear sooner. Dashboard layouts do not use this public-only behavior.
- Successful login now shows a centered MedWaste mark animation before redirecting to the intended destination; reduced-motion users skip the wait.
- Follow-up validation: `npm run lint` and `npm run typecheck` passed. Tests and a browser sweep were not run.
