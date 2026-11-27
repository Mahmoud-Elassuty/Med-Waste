# Phase 2A: Home data layer and skeleton

## Done

- Read the requested spec sections and inspected the primary Home design reference.
- Added shared package, product, and waste-type DTO schemas and exported types.
- Added Saturday-first weekday labels and typed, schema-validated local data modules.
- Added API data access, local/API source selection, and TanStack Query hooks.
- Added money and pluralization helpers, a resilient local cart store, and wired its count into the Navbar.
- Added public placeholder routes and the empty Home section skeleton.
- Added content TODO template and unit tests for the requested data helpers and behaviors.
- Matched demo product names, prices, stock, and waste-stream links to the Home design reference; kept product images empty.
- Renamed the design references to `docs/design/brand-identity.png` and `docs/design/home.png` and updated this progress note.

## In progress

- None.

## Blocked

- None.

## Approximate

- Product images remain empty pending approved product photography.
- Waste-stream color fields use `pending-content-review` until approved mappings are supplied. The short descriptions and risk labels need content review before launch.
- Home sections intentionally contain only screen-reader headings in this phase; no visual section design has been added.
- Design references are stored at `docs/design/brand-identity.png` and `docs/design/home.png`.

## Verification

- `npm run lint` — passed.
- `npm run typecheck` — passed.
- `npm run test` — passed (9 files, 26 tests).
- `npm run build` — passed; largest client JS chunk is 420.66 kB.

## Next

- Phase 2B can fill the hero section. Before launch, confirm package pricing and provide reviewed waste-stream colors and guidance, site contact details, and product imagery.
