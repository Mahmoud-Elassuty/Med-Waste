# MedWaste

MedWaste is a web platform for medical waste collection. It brings pickup scheduling, subscription plans, safety supplies, electronic manifests, and customer support into one place for clinics and healthcare facilities.

## Live application

- **Website:** [med-waste-client.vercel.app](https://med-waste-client.vercel.app/)
- **API health:** [med-waste-rho.vercel.app/api/health](https://med-waste-rho.vercel.app/api/health)

The React client and Express API are separate Vercel projects. The client forwards `/api/*` to the server so browser requests stay on the website's origin. Both projects use the free Vercel domain and HTTPS; no paid domain is needed.

## What the platform includes

- Public pages for plans, products, waste classification, the team, contact, and manifest verification.
- Customer accounts for subscriptions, pickup requests, orders, and account settings.
- Admin tools for customers, pickups, manifests, orders, products, inquiries, and plans.
- Customer notifications for admin instructions and important subscription, pickup, and order updates. Email delivery is optional and configured on the API server.
- A support chat backed by the server's Groq API proxy and a platform-specific knowledge base. The API key stays on the server.
- Responsive layouts for mobile, tablet, and desktop, with reduced-motion support.

**Payment is a demonstration flow.** Card fields are validated for realistic formatting, but no payment provider is connected and no real charge is made. Do not enter a real card number. The optional xAI/Hugging Face image assistant is separate from the Groq support chat and requires its own configured provider and credits.

## Technology

| Layer | Stack |
| --- | --- |
| Client | React 19, TypeScript, Vite, Tailwind CSS, Motion |
| API | Node.js, Express 5, TypeScript, Zod |
| Data and auth | PostgreSQL/Supabase, Prisma, Supabase Auth |
| Hosting and CI | Two Vercel projects, GitHub Actions |

The npm workspace contains `client/`, `server/`, and `shared/`. Database migrations are committed in `server/prisma/migrations/`. On `main`, a migration commit triggers the production GitHub Actions workflow, which backs up the database before running `prisma migrate deploy`. Migrations never run during API startup.

## Run locally

Requires Node.js 20.19+ and npm 10+.

```sh
npm ci
```

Copy `server/.env.example` to `server/.env` and set the required Supabase and PostgreSQL values. Copy `client/.env.example` to `client/.env` only if you need local overrides. Keep all real credentials in ignored environment files or hosting secrets.

```sh
npm run dev
```

Open `http://localhost:5173` for the client and `http://localhost:4000/api/health` for the API. The local client proxies `/api` to the server. `VITE_USE_MOCK=true` enables a browser-only demo; production uses the real API.

## Production setup

1. Configure the server project's `DATABASE_URL`, `DIRECT_URL`, Supabase variables, `CLIENT_ORIGIN`, and optional `GROQ_API_KEY`. Set `CLIENT_ORIGIN` to `https://med-waste-client.vercel.app`. For customer email notifications, also set `BREVO_API_KEY`, `NOTIFICATION_FROM_EMAIL` (a sender verified in Brevo), and optionally `NOTIFICATION_FROM_NAME` in the server environment. Keep the API key off the client.
2. Keep the client project's `VITE_API_URL` empty so its `/api` rewrite is used. Set `VITE_USE_MOCK=false`. Enable `VITE_FEATURE_AI` only if the optional image assistant is configured.
3. Commit a new migration on `main` before deploying code that needs it, and wait for the **Production database migration** workflow to pass. The workflow can also be started manually on `main`.
4. Create the real admin account with `npm run admin:create --workspace server` from a secure local environment. Never commit an admin password.
5. Deploy both Vercel projects from `main`, then check the website, API health, registration, session refresh, and admin sign-in.

See [deployment and backup instructions](docs/backend/b9-free-deployment.md), [Groq support chat setup](docs/backend/b9-groq-support-chat.md), and [AI assistant setup](docs/backend/b9-ai-assistant.md) for the full configuration. Supabase Free does not provide managed daily backups; the repository includes a GitHub Actions logical backup workflow.

The Brevo free plan currently permits up to 300 email sends per day. If email is unconfigured or a send fails, the customer still gets the in-app notification and the admin can see its email status on the customer details page. The API waits for Brevo's response before finishing the request; a `sent` status means Brevo accepted the message, not that the recipient opened it.

## Project references

- [Current specification](docs/spec/medwaste-spec-v1_2.md) and [original requirements](docs/medwaste-spec-v1.1.md)
- [Backend and domain notes](docs/backend/)
- [Contribution guide](CONTRIBUTING.md)

The repository ignores `.env` files, build output, dependencies, and local test artifacts. Do not commit patient information, credentials, or production database exports.
