# F2 contracts and mock API progress

## Starting audit

- Branch `f2-contracts-mock` is checked out and the working tree was clean at start.
- No `AGENTS.md` was found in the repository. The v1.1 source is `docs/medwaste-spec-v1.1.md`; it predates this phase and includes driver, payment, cron, and notification decisions superseded by this task.
- Shared workspace currently has only public DTO schemas and constants (`shared/src/schemas`, `shared/src/constants`); no pickup state machine exists.
- Client has static catalogs in `client/src/content`, TanStack Query hooks with a local/API toggle, and a fetch wrapper under `client/src/lib/api.ts`. No MSW package or mock database existed at start.
- Server is a phase-0 Express health endpoint; F2 uses a client-side MSW in-memory API and does not add a real backend or screens.

## Work plan and status

- [x] Write v1.2 delta spec at `docs/spec/medwaste-spec-v1_2.md`, with explicit open items.
- [x] Add shared Zod contracts, enums, piaster money helper, pickup state machine, and unit tests.
- [x] Add MSW browser/Node setup, seeded in-memory data, validated REST endpoints, mock auth, and reset support.
- [x] Add typed API wrappers and centralized resource hooks/query keys; migrate package/product hooks.
- [x] Add endpoint and lifecycle tests; keep existing package/shop behavior and `?state=` preview forcing.
- [x] Run lint, typecheck, tests, and build; record results and endpoint/account details below.

## Final verification

- `usePackages` calls the typed `getPackages` API hook and `useProducts` calls `getProducts`; existing page/component props remain unchanged.
- Confirmed no driver role, route, nav, data field, or driver-specific endpoint remains in `client/src`, `shared/src`, or `server/src`. Historical v1.1 and earlier progress notes remain as historical records.
- `npm run lint`: passed.
- `npm run typecheck`: passed for shared, server, and client.
- `npm test`: passed, 27 test files and 138 tests.
- `npm run build`: passed for shared, server, and client.
- Dashboard audit note: the existing router smoke tests pass, but the checked-in legacy layouts still contain an Admin Reports nav entry and a customer Billing bottom-nav entry (`client/src/layouts/AdminLayout.tsx`, `client/src/layouts/CustomerLayout.tsx`). No dashboard layout changes were made as part of this F2 follow-up.

## Decisions and blockers

- Money is stored as integer piasters. Existing UI DTOs remain EGP-facing and are adapted only at the typed client boundary.
- MSW was not present in the dependency tree; it has now been added to the client workspace.
- No real auth, server routes, Prisma model updates, forms, or new pages are part of this work.

## Seed credentials

- Admin: `admin@medwaste.test` / `DemoAdmin123!`
- Customer: `mariam@nileclinic.medwaste.test` / `DemoCustomer123!` (active subscription)
- Other customer seeds use `DemoCustomer123!`; seeded subscription statuses are intentionally mixed.
