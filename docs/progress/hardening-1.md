# Hardening 1 — performance and docs

## Starting point

- Branch: `hardening-1-performance-docs`, created from updated local `main` at `b4ae46f` after merging the finished public Contact/About/manifest-verification work.
- Working tree was clean after the branch was created.
- Baseline production bundle: Vite 7.3.8 transformed 1,011 modules. The entry chunk was 625.65 kB (188.35 kB gzip), above the requested 250 kB entry budget. The next largest JavaScript chunks were React at 141.13 kB (48.20 kB gzip) and the shared `index-DLdv-cz4.js` at 95.27 kB (25.17 kB gzip). CSS was 106.45 kB (26.23 kB gzip).
- Baseline command note: `npm run build` first hit a sandbox `spawn EPERM`; the elevated retry then failed while TypeScript emitted an existing shared test artifact (`TS5033`/`UNKNOWN`). Running Vite directly succeeded and produced the bundle measurements above. This will be investigated during final validation.

## Progress

### Performance and media

- Split React, router, query, form, motion, primitive and icon dependencies into dedicated Vite chunks. Route pages stay lazy loaded, and `RouteChunkBoundary` provides a route-level recovery screen when a lazy chunk fails.
- Added a production bundle guard: entry limit 250 KiB, per-chunk limit 500 KiB, and checks against shipping seeded credentials or MSW-only markers.
- Converted the 2,129,412-byte hero poster JPEG to `client/public/media/hero-poster.webp` (18,402 bytes); kept the JPEG source in `scripts/assets/hero-poster-source.jpg`. The 4,566,658-byte MP4 is under the 6 MB target. An approved WebM encode remains a content TODO.
- Added the reproducible `npm run optimize:media` script and updated the poster references, social preview and HTML metadata. The shop banner and product imagery were left intact.

### Route, date and accessibility checks

- Added route smoke coverage for public pages, customer routes and seeded admin detail routes, including one `h1` and no console errors; added an admin internal-link route-table guard.
- Kept the existing shared status contrast check and added the standalone timezone date matrix. `npm run test:dates` passed all five UTC, Los Angeles and Cairo boundary cases, including the leap day.
- Standard Vitest runs skip the date matrix when `TEST_NOW` is absent; `test:dates` sets an explicit instant and timezone for each case.

### Dependencies and build boundary

- Updated dependencies within their declared compatible ranges. At audit time, `npm outdated` showed no current-to-wanted gaps; the newer releases were major upgrades. `npm audit` reported 8 findings (1 moderate, 5 high, 2 critical). Remaining remediations require major upgrades (including Prisma 7, Vitest 5 and Zod 4), so they are documented for a separately tested upgrade rather than mixed into this hardening pass.
- Added `shared/tsconfig.build.json` so the shared production build emits library code without compiling test artifacts. This resolved the baseline TypeScript build failure.
- Added `client/.env.example`, clarified local setup and mock behavior in `README.md`, and documented the current `/api` client/MSW versus `/api/v1/health` Express prefix mismatch plus production-only requirements in `docs/backend/`.
- Updated `docs/CONTENT_TODO.md` with outstanding image credits, supplier imagery, video encoding and claim approvals.

### Cart, checkout and contact follow-up

- The public Navbar cart control now opens the shared drawer and stays on the current page. The drawer retains quantity editing/removal; its Checkout action closes the drawer and routes to `/checkout`.
- Product checkout is available to guests. The mock `POST /api/guest/orders` contract stores a guest contact snapshot and creates a placed order; admin orders and overview now show that snapshot when there is no customer account. The request remains payment-free and mock-only.
- Fixed the selected Contact topic chip so its text uses ink on the yellow selected background.
- Updated the related integration and component tests for drawer auto-open, item edits/removal, checkout navigation, guest orders and the current plan-checkout path. The date matrix now skips in the ordinary suite and is exercised by the dedicated script.

## Final validation

- `npm run lint`: passed.
- `npm run typecheck`: passed; the subsequent production build also ran client TypeScript build mode successfully after the final test edits.
- `npm run test:dates`: passed, 5/5 timezone cases.
- `npm run build`: passed. The production output has 1,012 transformed modules; the largest JavaScript chunk is `vendor-react` at 230.08 kB (raw Vite report).
- `npm run check:bundle`: passed. Entry is 163.6 kB (45.8 kB gzip), 101 JavaScript chunks checked; no mock-only markers found.
- Final `npm test -- --maxWorkers=2`: 527 passed, 1 skipped, 1 failed. The sole failure was the journey test's 1-second wait racing the login success transition (900 ms plus request/render time). Increased the test's route-transition wait and reran that journey file independently: 1/1 passed. The full suite was not run a third time to stay within the prompt's two-rerun limit. Vitest axe checks also print the existing JSDOM canvas `getContext` warning; it does not fail those checks.
