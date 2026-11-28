# Official logo, compact CTA, and footer update

## Done

- Replaced the prior logo trace with a clean `currentColor` SVG trace of the official mark in `docs/design/logo-source.png`. Added a simplified silhouette for small sizes, updated the favicon and Open Graph/Twitter image, and verified the mark at 512 px and 16 px beside the source in `.scratch/logo-comparison.png`.
- The supplied logo image contains the symbol only. The lockup keeps the live Fraunces wordmark because the footer reference uses the same serif style; no custom wordmark was included in the mark asset.
- Kept the logo link accessible as “MedWaste home” and the adjacent mark decorative. The styleguide still shows on-light, on-dark, reverse, app icon, favicon, and simplified mark states.
- Sampled the footer background as **`#F6F8F7`** and added the `footer` Tailwind token. Footer text colors meet AA contrast on that sample: slate `#566B6E` 5.29:1, teal `#12414A` 10.47:1, and ink `#0A1F26` 15.92:1. Social links, focus states, and dividers remain visible.
- Set the site contact content to the requested placeholders: `Egypt`, `+20 000 000 0000`, `hello@example.com`, `Sat–Thu`, and `#` social URLs. The license remains unset. Added a placeholder-pattern test for phone and email.
- Placeholder notices render in development or when `VITE_SHOW_PLACEHOLDER_NOTES=true` outside production; production builds suppress them. Added tests for development, override, and production behavior.
- Reduced CTA padding and type scale, set both buttons to `md`, and reduced the decorative mark. Measured CTA height: **363 px at 1280 px** and 315 px at 360 px.
- Updated `docs/CONTENT_TODO.md` with current placeholders and logo metadata asset path.
- Captured screenshots in `.scratch/logo-footer/`: `navbar-1280.png`, `navbar-360.png`, `footer-1280.png`, `footer-360.png`, `cta-1280.png`, `cta-360.png`, `styleguide-logo-1280.png`, and `styleguide-logo-360.png`. Browser checks found no horizontal overflow at 1280 px or 360 px.
- Quality gates: `npm run lint` passed; `npm run typecheck` passed; `npm run test` passed (17 files, 75 tests); `npm run build` passed.

## In progress

- None.

## Blocked

- None.

## Approximate

- The logo is traced from the supplied raster because no `docs/design/logo.svg` was present. The vector matches the silhouette and proportions closely; it is flat rather than shaded like the raster and has small contour differences. The supplied PNG has no wordmark, so Fraunces remains live text based on the footer reference.
- The development footer screenshots show the requested placeholder notices; these are omitted from production output.

## Next

- Replace the marked site contact placeholders and approve the public tagline, content, and claims before launch. Supply an official SVG if exact source curves are required.
