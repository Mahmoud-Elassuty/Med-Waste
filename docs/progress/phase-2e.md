# Phase 2E: CTA, Footer, SEO, Performance, and Final QA

## Done

- Built the centered dark CTA band with its eyebrow, Fraunces heading, supporting line, register/packages actions, and clipped decorative LogoMark watermark.
- Refactored the footer to read address, contact details, socials, and license only from `client/src/content/site.ts`. Removed the Design delivery column. Added the requested legal and Verify Manifest destinations, dynamic year copyright, and tagline. License text is omitted while `site.license` is unset; placeholder notices render only in development.
- Added placeholder routes for `/terms`, `/privacy`, `/medical-waste-policy`, and `/verify`.
- Added Home title, description, canonical, Open Graph, Twitter, theme-color, and favicon metadata. Organization JSON-LD is omitted while the site contact values are placeholders; it is built only from configured site values.
- Deferred Packages, Shop, Waste Guide, Partners, and CTA code behind intersection-triggered `React.lazy` boundaries. Skeleton fallbacks reserve responsive section height. The hero remains eager.
- Added page-level axe, one-H1, heading order, landmark, SEO, skip-link keyboard, deferred-space, footer license, legal-link, and CTA tests.
- Keyboard-only walkthrough: press Tab from the page start to “Skip to content”, press Enter, and confirm focus and scroll move to `#main-content`. Continue with Tab through the shared Navbar, Packages, Shop, Waste Guide controls, CTA actions, and footer links; focus remains visible and follows the page’s visual order. The page exposes header, main, and footer landmarks with one Home H1 and ordered section headings.
- Captured production Home screenshots and checked document width at each requested viewport; no horizontal overflow was measured:
  - `.scratch/phase-2e/home-360.png` — 360 px
  - `.scratch/phase-2e/home-768.png` — 768 px
  - `.scratch/phase-2e/home-1280.png` — 1280 px
  - `.scratch/phase-2e/home-1920.png` — 1920 px
  - `.scratch/phase-2e/home-360-waste-guide.png` — scrolled 360 px Waste Guide detail
- Hero media check: `hero.mp4` is 2,905,640 bytes (~2.91 MB), loads and advances in headless Edge; `hero-poster.jpg` is 2,129,412 bytes (~2.13 MB) and loads at 2816×1536. The MP4 is under 6 MB; the poster exceeds the 300 KB target. `hero.webm` is missing. The page references WebM then MP4 and uses the poster fallback. No media files were changed.
- Quality gates pass: `npm run lint`, `npm run typecheck`, `npm test` (15 files, 69 tests), and `npm run build`. Page-level axe reports no violations.
- Production JS entry is `index-Cqu1ekQW.js`, 425.61 kB (135.64 kB gzip), versus Phase 2D’s `index-DisR7fI_.js`, 424.72 kB (135.43 kB gzip). Home route code is split into `Home` at 11.00 kB (3.88 kB gzip) and `HomeSections` at 17.67 kB (5.12 kB gzip), loaded as sections approach. The entry target under 300 kB was not reached; the shared bootstrap remains about the same size. No emitted chunk exceeds 500 kB; the largest lazy chunk is WasteGuideSection at 165.08 kB (56.23 kB gzip).
- Updated `docs/CONTENT_TODO.md` with all current `claim_` keys, placeholders, and missing/oversized assets.

## In progress

- None.

## Blocked

- None.

## Approximate

- The pinned desktop Waste Guide section is approximately 3,375 px tall, leaving substantially more vertical whitespace than the compact card-stack shown in `docs/design/home.png`. At narrow width, the six stream cards appear as a longer list rather than the single compact guide card shown in the reference.
- The supplied reference’s partner strip is absent because there are no approved partners in `client/src/content/partners.ts`.
- Shop cards use category SVG illustrations because the three approved product WebP files are not present.
- Footer contact, address, hours, social links, and license are omitted because `client/src/content/site.ts` still has empty placeholder values. The reference shows those details and a light footer; the implemented footer retains the existing dark brand treatment.
- The shared Navbar shows Dashboard and cart controls from the prior unified Navbar requirement, while the reference screenshot does not show these controls. The optional AI launcher remains hidden by default, as its feature flag is off.
- The 360 px full-page Edge capture did not rasterize off-viewport Waste Guide card contents in one pass; the additional scrolled screenshot confirms the actual cards render. All six cards are present and no overflow occurs.
- The video has no WebM source, and the poster exceeds the requested size threshold. MP4 playback works; replacing or optimizing these assets requires approved media.
- The initial JS entry is 0.89 kB larger than the Phase 2D build and is still above the 300 kB target. Below-the-fold Home components are split and deferred, but the shared bootstrap bundle dominates the entry.

## Next

- Verify all listed claims and provide approved contact/business details, license wording, partner identities, product images, WebM video, and an optimized/approved poster before launch.
- Consider profiling the shared bootstrap imports separately if reducing the initial entry below 300 kB remains a launch target.
