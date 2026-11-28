# B2 authentication

The API now supports register, login, refresh, me, change-password, and logout. Supabase Auth stores passwords and refresh sessions. MedWaste `User.id` equals the Supabase Auth user ID for new accounts; `User.role` in PostgreSQL is the authority for customer/admin access. Public registration always creates a customer and a matching `Customer` row. It creates an email-confirmed Auth user so registration can return a session immediately; application email verification can be added as a separate product decision.

The browser keeps the access token in memory. The API sets a refresh token in an HttpOnly, Secure (production), SameSite=Lax cookie scoped to `/api/auth`. On page load the client calls `/api/auth/refresh`, then `/api/auth/me`. A failed refresh signs the browser out. If a protected API request returns 401, the client retries once after one shared refresh request. Auth responses are not cached. The current Supabase access-token lifetime is 60 minutes; Supabase's default is one hour. It can be shortened under Authentication > Sessions in the Supabase dashboard if needed. The API cannot override the project's access-token lifetime.

The server accepts only the configured `CLIENT_ORIGIN` for browser requests and verifies the `Origin` header on auth routes. When frontend and API are hosted as separate Vercel projects, route browser `/api/*` requests through the frontend rewrite so the cookie stays same-site. Configure `CLIENT_ORIGIN` with the frontend origin. Do not put the secret key, database URLs, refresh token, or access token in Vite environment variables or localStorage.

All `/api/admin/*` routes require an admin bearer token; all `/api/me/*` routes require a customer bearer token. Each future domain endpoint must also check record ownership. B2 does not implement those B3–B7 endpoints.

To create an admin, supply `ADMIN_EMAIL`, `ADMIN_PASSWORD` (12+ characters), `ADMIN_NAME`, and `ADMIN_PHONE` to the server process and run `npm run admin:create --workspace server`. The script never prints the password. Do not use the demo credentials from MSW. The admin account is not created automatically by a deployment or seed.

The first admin account was created and verified on the connected Supabase project. Its bootstrap password was removed from the local `.env` file after verification.

Verification: `npm run check:auth --workspace server` creates and removes a temporary real Supabase customer against the local API. Pass an API origin after `--` to test the hosted deployment. It exercises registration, identity, customer denial on the admin route, refresh, password change, logout, and login. Unit tests cover unauthenticated route protection, invalid registration, request origin, and in-memory token storage.
