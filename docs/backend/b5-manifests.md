# B5 — collection and manifests

Branch: `codex/b5-manifests`, started from clean `main` at B4 commit `1eb70ca`.

`POST /api/admin/pickups/:id/collect` validates actual kilograms, uses the shared `transitionPickup` lifecycle, replaces the pickup's item weights, appends the collected status, allocates a yearly `MW-YYYY-000001` number from `Counter`, and creates a manifest with a cryptographically random 24-byte verification code. These writes run in one Prisma transaction after locking the customer row. A repeated collection is rejected; a failure rolls back the entire collection. `POST /api/admin/pickups/:id/complete` requires the manifest and appends the completed status.

Authenticated customers can list their own manifests and download their PDF. Administrators can list all manifests and download any PDF. The PDF includes the facility, recorded weights, total, collection details, verification code and QR. The public `GET /api/manifests/verify/:code` returns only number, issue date, facility name, streams, weights, total and issuer. The public QR endpoint generates an image pointing to the verification page; it validates the code exists first. PDF and list routes never expose another customer's records.

The client enables Download PDF when using the real API. The existing development mock keeps the button disabled until B8 switches the client to the real server. QR appears in the administrator manifest modal when the real API is selected. Configure `CLIENT_ORIGIN` to the public client origin before publishing, so the QR resolves correctly.

Verification: `npm run check:manifests --workspace @medwaste/server` creates disposable customer and administrator accounts, exercises collection, duplicate rejection, persisted weights, owner and role boundaries, the minimal public projection, QR and PDF responses, and completion. It deletes only its temporary records. The shared yearly counters may retain harmless number gaps after the check. No new migration was required.
