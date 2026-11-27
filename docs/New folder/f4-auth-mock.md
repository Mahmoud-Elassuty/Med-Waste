# F4 mock authentication progress

## Starting audit

- Branch `f4-auth-mock` is checked out and the working tree was clean at start. No `AGENTS.md` was found.
- Public routes live in `client/src/routes/router.tsx` under `PublicLayout`; dashboard shells are `client/src/layouts/CustomerLayout.tsx`, `AdminLayout.tsx`, and the shared `DashboardShell.tsx`. Customer home is `/app`; admin home is `/admin/overview`.
- Existing mock auth endpoints and shared contracts are in `client/src/mocks/handlers.ts`, `client/src/lib/api.ts`, and `shared/src/schemas/domain.ts`. Login and register were still placeholders; `useCurrentUser` synthesized a DEV role from `VITE_DEV_ROLE`, with no real session provider or route guards.
- The existing Navbar already links Login to `/login` and Get Started to `/register`; it will remain untouched.

## Scope and implementation plan

- Add a shared registration form schema, a real session provider with safe localStorage and memory fallback, guest/role guards, and login/register forms using existing inputs/buttons and translations.
- Preserve safe `next` and package `plan` destinations, add seeded quick-login controls in DEV, and show account identity/sign-out in the shared dashboard topbar.
- Add focused auth, guard, storage, plan handoff, and accessibility tests. Do not add product screens or change public brand components.

## Status

- [x] Implementation
- [x] Lint, typecheck, test, and build

## Route behavior

| Route | Access | Result |
| --- | --- | --- |
| `/login` | Public; authenticated users go to their role home | Login form; accepts safe `next` or customer `plan` handoff |
| `/register` | Public; authenticated users go to their role home | Customer registration form; preserves `plan` and safe `next` |
| `/app/*` | Customer | Shared customer dashboard shell; `/app` is home |
| `/app/dashboard` | Customer compatibility route | Redirects to `/app` |
| `/app/subscription?plan=<id>` | Customer | Dashboard subscription placeholder with the selected plan preserved |
| `/admin/*` | Admin | Shared admin dashboard shell; `/admin` redirects to `/admin/overview` |
| Other public routes | Public | Continue through the existing public shell |

## Final verification

- Replaced the DEV role stub with a session restored through `GET /api/auth/me`, localStorage token persistence with an in-memory fallback, and role/guest guards.
- Added shared-Zod/RHF login and registration forms, field validation and server errors, accessible password toggles and focused error summaries, plan/next redirect handling, and DEV-only quick-login buttons for the seeded admin, active customer, and pending customer.
- The shared dashboard topbar now shows the signed-in facility (or Admin), links to Settings, and signs out by clearing the token and query cache before returning to `/`.
- Verified the existing Navbar Login and Get Started links target `/login` and `/register`; the Navbar component was not changed.
- `npm run lint`: passed.
- `npm run typecheck`: passed for shared, server, and client.
- `npm test -- --reporter=dot --maxWorkers=4`: passed, 29 files and 171 tests.
- `npm run build`: passed for shared, server, and client. Vite reports the existing application bundle-size warning for a chunk above 500 KB.
