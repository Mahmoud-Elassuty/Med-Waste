# Admin pickups and manifests QA checklist

Automated checks use Vitest, Testing Library, MSW, and vitest-axe. The viewport tests set `window.innerWidth`; JSDOM does not lay out Tailwind CSS, so the tests verify state rendering and axe results, not pixel-level overflow. A real-browser visual pass remains necessary before release.

Viewport columns show where the tests explicitly set a width. A dash means that width was not exercised for that page/state.

| Screen / state | 360 px | 390 px | 768 px | 1024 px | 1280 px | 1536 px |
| --- | --- | --- | --- | --- | --- | --- |
| Pickups list — ready | Table/card DOM and axe via create journey | — | — | — | Ready list and axe | — |
| Pickups list — loading | Forced state and axe | — | — | — | — | — |
| Pickups list — empty | Forced state and axe | — | — | — | — | — |
| Pickups list — error | Forced state and axe | — | — | — | — | — |
| Pickup detail — ready | Detail and axe | — | — | — | Confirm-date interaction | — |
| Pickup detail — loading | Forced state and axe | — | — | — | — | — |
| Pickup detail — not found | — | — | — | — | Unknown pickup state | — |
| Pickup detail — error | Forced state and axe | — | — | — | — | — |
| Create pickup drawer — validation/create | Validation focus, confirmed create, toast link | — | — | — | — | — |
| Record collection dialog — validation/success | Summary focus, stream add/remove, completed pickup, manifest | — | — | — | — | — |
| Manifests list — ready/search/pagination | — | — | — | — | Filters, 12-row pagination, route links | — |
| Manifests list — loading | Forced state and axe | — | — | — | — | — |
| Manifests list — empty | Forced state and axe | — | — | — | — | — |
| Manifests list — error | Forced state and axe | — | — | — | — | — |
| Manifest modal — ready | Opened from collection journey; axe | — | — | — | Filter-preserving route modal; axe | — |
| Manifest modal — not found | — | — | — | — | Unknown manifest route | — |

## Interaction checks

- [x] The Record collection action is available for scheduled pickups from both the list action menu and pickup detail.
- [x] Collection validates actual weights, focuses the error summary, allows stream removal/addition, and stores an optional collector name and Cairo collection timestamp.
- [x] Collection issues one manifest, then calls the separate completion endpoint. A failed completion or manifest reload has a targeted retry action.
- [x] Customer pickup and manifest endpoints expose the completed pickup and issued manifest immediately after admin collection.
- [x] Manifest list search covers manifest numbers and verification codes; date range and page state are kept in the URL; pagination is 12 per page.
- [x] Manifest code copy has Clipboard API and textarea fallback coverage. The route modal preserves list filters and has a not-found state.
- [x] Create pickup supports keyboard-searchable customers, active-subscription gating, off-plan warnings, address/city, notes, confirmed-by-default, and server-provided next dates after a weekly-limit response.
- [x] The MSW contract tests cover extra/removed streams, collection and completion order, active subscription checks, confirmed creation, weekly cap details, and customer visibility.
- [ ] Real-browser layout and focus-order pass at 360, 390, 768, 1024, 1280, and 1536 px. JSDOM does not measure rendered horizontal overflow.

## Scope notes

- The binding admin decisions prohibit driver/team concepts. The form uses only the generic “Collected by” label with “Name (optional)” placeholder and persists `collectedBy`; it adds no driver/team field.
- The success-dialog HTML visual reference was not present in `docs/design/admin`; the success view follows the written collection requirements and existing modal primitives.
- No entries were added to `docs/CONTENT_TODO.md`.
