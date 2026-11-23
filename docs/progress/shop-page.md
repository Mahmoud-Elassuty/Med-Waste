# Shop and product details

## Done

- Added `/shop` with URL-backed category, stream, and search filters; loading, empty, retry, and no-match states; and a shared cart drawer.
- Added the supplied `docs/design/shop banner.jpg` photo as the Shop hero background. The design source remains unchanged; the app uses `client/public/shop-banner.jpg`.
- Condensed the sticky filters into a compact two-row control: category chips and search share the first row, with waste-stream chips on the second.
- Added `/shop/:slug` product detail pages. Shop cards navigate directly to details without a quick-view dialog; the navbar cart opens the same drawer over the current page.
- Added starter kits with product links, per-item photos or illustrations, a compact total panel, and a highlighted add action below the kit contents.
- Matched add-to-cart styling across Shop, starter kits, product details, Home featured products, cart suggestions, and waste-guide recommendations.
- Removed development-only placeholder notices and the colour-code disclaimer, and tightened footer spacing. Contact details remain synthetic until the business approves replacements.
- Removed the colour-code disclaimer that appeared directly above page footers.
- Kept supplied product photo mapping: `unnamed (1).jpg` infectious bags; `(2).jpg` 5 L sharps container; `(4).jpg` stream labels; `(5).jpg` pharmaceutical bin; `(6).jpg` pathological container; `(7).jpg` chemical container; `(11).jpg` general waste bags. Five newer demo products use generated illustrations.
- Kept the navbar in its own solid white sticky row above the home hero; the video occupies only the hero area below it. Playback retries once media data is ready and the video stays hidden until playback starts, preventing a black frame on return.

## Validation

- Lint, typecheck, all 126 tests across 25 files, and the production build passed.

## Approximate

- Product names, kit contents, prices, and stock are demo values pending approval. Contact details are synthetic and need confirmation. Photo attribution fields remain incomplete in `docs/IMAGE_CREDITS.md`.
