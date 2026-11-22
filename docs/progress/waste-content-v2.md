# Waste stream content and products

## Done

- Added reviewed-for-neutrality waste stream copy for all six types: descriptions, Goes here / Never here examples, handling steps, notes, and container function text. Kept every waste color as `pending-content-review` with the launch review marker.
- Made sorting examples, accent colors, container function text, handling instructions, and the four-step guidance type-specific. The Pathological positive example accent now uses the Pathological token.
- Corrected the risk badge flow, removed the loose caption under the container illustration, and moved its function label into the guidance block. Reduced the container illustration and shifted it right.
- Kept the Pathological and Pharmaceutical hero names on a single line by reducing only those two heading sizes; verified both at a 1280 px viewport.
- Added seven demo product records with waste-stream-specific recommendations and local supplied photos. Home product cards now present the 4:3 source images in matching 4:3 frames.
- Added `docs/IMAGE_CREDITS.md` and updated `docs/CONTENT_TODO.md` with approval and launch review requirements.
- Left the Navbar, logo, and Footer files unchanged.
- Quality gates passed: `npm run lint`, `npm run typecheck`, `npm run test` (22 files / 103 tests), `npm run build`, and `git diff --check`.

## In progress

- None.

## Blocked

- None.

## Approximate

- Product prices and stock are demo values pending approval. Supplied product images are mapped as requested, but their supplier source and license details are not documented yet.
- The prompt named the pathological product “Leak-Proof Specimen Container”; used “Pathological Specimen Container” instead because “leak-proof” is an absolute performance claim that has not been verified.
- Guidance is neutral and instructs facilities to follow their own procedures. A qualified infection-control or medical-waste reviewer still needs to approve operational details and jurisdiction-specific color rules.

## Product photo mapping

- `unnamed (1).jpg` — Infectious Waste Bags (`MW-DEMO-BAG-001`)
- `unnamed (2).jpg` — Sharps Container, 5 L (`MW-DEMO-SHARP-001`)
- `unnamed (4).jpg` — Waste Stream Labels (`MW-DEMO-LABEL-001`)
- `unnamed (5).jpg` — Pharmaceutical Waste Bin (`MW-DEMO-PHARMA-001`)
- `unnamed (6).jpg` — Pathological Specimen Container (`MW-DEMO-PATH-001`)
- `unnamed (7).jpg` — Chemical Waste Container (`MW-DEMO-CHEM-001`)
- `unnamed (11).jpg` — General Waste Bags (`MW-DEMO-GEN-001`)

## Next

- Complete the source, license, author, and attribution details in `docs/IMAGE_CREDITS.md` before launch.
- Obtain qualified content review and official, facility-specific references before publishing the sorting and handling guidance or replacing the pending color values.
- Approve all demo product names, descriptions, prices, and stock levels before launch.
