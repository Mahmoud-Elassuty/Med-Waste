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

## Customers and subscriptions QA matrix

Customer screen checks use Vitest, Testing Library, MSW, and axe. Each marked viewport sets `window.innerWidth` and asserts the document width does not exceed it. JSDOM does not apply the production Tailwind breakpoints or calculate rendered layout, so the matrix records automated viewport assertions rather than a visual-browser inspection.

| Screen / state | 360 px | 390 px | 768 px | 1024 px | 1280 px | 1536 px |
| --- | --- | --- | --- | --- | --- | --- |
| Customers list — ready, count, table/card DOM, pagination | Automated + axe | Automated + axe | Automated + axe | Automated + axe | Automated + axe | Automated + axe |
| Customers list — URL filters, search, quick pill, invalid params | — | — | — | — | Automated | — |
| Customers list — no results | — | — | — | — | Automated | — |
| Customers list — loading | Forced + axe | — | — | — | — | — |
| Customers list — empty | Forced + axe | — | — | — | — | — |
| Customers list — error | Forced + axe | — | — | — | — | — |
| Customer detail — active | Automated + axe | Automated + axe | Automated + axe | Automated + axe | Automated + axe | Automated + axe |
| Customer detail — pending | — | Action matrix + axe | — | — | — | — |
| Customer detail — expired | — | Action matrix + axe | — | — | — | — |
| Customer detail — cancelled | — | Action matrix + axe | — | — | — | — |
| Customer detail — no subscription | Automated + axe | — | — | — | — | — |
| Customer detail — active over limit | — | — | — | — | Overage + axe | — |
| Customer detail — email-matched inquiry | — | — | — | — | Case-insensitive match + axe | — |
| Customer detail — unknown id / not found | — | — | — | — | Automated + axe | — |
| Customer detail — loading | Forced + axe | — | — | — | — | — |
| Customer detail — error | Forced + axe | — | — | — | — | — |
| Activate plan dialog | — | Requested package + computed date + axe | — | — | — | — |
| Reactivate dialog | — | Expired/cancelled + axe | — | — | — | — |
| Assign plan dialog | — | No-subscription + axe | — | — | — | — |
| Extend, change-package, cancel dialogs | Axe | — | — | — | — | — |
| Edit details drawer — validation and duplicate email | — | Validation + duplicate email + axe | — | — | — | — |

CSV quoting, formula protection, BOM, filtered export rows, renewal boundaries, subscription period boundaries, notes privacy, and the subscription operation transitions are covered by unit and MSW contract tests. A real-browser visual and focus-order pass remains unverified.

## Admin overview QA matrix

The Overview page uses Testing Library, MSW, and vitest-axe. Tests set the requested viewport width and assert the week strip is an internal horizontal scroller. JSDOM does not apply Tailwind layout or measure real overflow, so browser layout and focus-order verification remains a release check.

| Screen / state | 360 px | 390 px | 768 px | 1024 px | 1280 px | 1536 px |
| --- | --- | --- | --- | --- | --- | --- |
| Overview — busy queues, links, week strip | Automated + axe | Automated + axe | Automated + axe | Automated + axe | Automated + axe | Automated + axe |
| Overview — quiet queues and empty copy | Automated + axe | Automated + axe | Automated + axe | Automated + axe | Automated + axe | Automated + axe |
| Overview — loading | Forced + axe | Forced + axe | Forced + axe | Forced + axe | Forced + axe | Forced + axe |
| Overview — error and retry | Forced + axe | Forced + axe | Forced + axe | Forced + axe | Forced + axe | Forced + axe |
| Overview — confirm pickup + activate plan | — | — | — | — | Dialog actions, model refresh + axe | — |
| Overview — refresh and exact-date href | — | Automated + axe | — | — | — | — |

The Admin Overview tests exercise the data model and links at each width. A browser-based visual overflow and focus-order pass has not been recorded.
