# B3 — packages, subscriptions, customers

Branch: `codex/b3-subscriptions-customers` (started from clean `main` at `4548d5a`).

The server now serves the existing client contract for public packages, customer profile and subscription requests, and administrator customer management. A customer plan request records a **pending** subscription with a simulated checkout marker. It does not activate pickup access. An administrator activates the plan manually and can then extend it, change its package, cancel it, or expire it. Each administrator action writes an append-only `SubscriptionEvent` in the same database transaction as the subscription change. Customer notes are append-only too. Package edits keep the single-popular-plan rule.

Routes are mounted after the B2 role guards. Customer requests only read or change their own record. Administrator routes require the admin role. The subscription response omits the internal checkout marker and follows the shared DTO schema. Changing an account email updates Supabase Auth and the application records together, with a compensating Auth update if the database write fails.

Verification: `npm run check:subscriptions --workspace @medwaste/server`. It creates disposable customer and admin accounts, checks pending request, admin activation and customer pickup eligibility, extension, cancellation, audit events, notes, and role denial. It removes only those temporary accounts and their data. Because the database protects audit rows with append-only triggers, the script temporarily disables those two triggers inside a locked transaction and enables them before commit. The transaction rolls back on failure.

No payment provider or card data is used. B4 will add the actual pickup API; B8 will switch the client from mock handlers to these server routes.
