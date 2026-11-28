# Backend data model draft

The draft below is now implemented by B1 in `server/prisma/schema.prisma` and two committed migration files. Domain APIs still use browser MSW until the later phases connect them. B1 differences from the original draft: Supabase Auth owns passwords/sessions (no password column); orders support customer/admin owners and guest contact snapshots; manifests snapshot the facility name; orders/subscriptions have a `simulated` checkout marker only, with no provider, card details, charge, or payment receipt. See `b1-foundation.md` for protection and seeding rules.

## Proposed entities

| Entity | Draft fields and relationships | Constraints / notes |
| --- | --- | --- |
| `User` | Supabase Auth `id`, `name`, normalized `email`, `phone`, `role`, timestamps; optional one-to-one `Customer` | Unique email; role enum is only `customer` or `admin`. Supabase Auth owns credentials; manual real-admin provisioning comes in B2. |
| `Customer` | `id`, `userId`, `facilityName`, `contactName`, `email`, `phone`, nullable `address`, nullable `city`, timestamps | Unique `userId`; email reflects login identity. Address/city required by pickup validation before the first request. |
| `Package` | `id`, `code`, `name`, pickup/weight limits, `priceMonthlyPiasters`, overage/extra pickup piasters, features, active/popular flags, sort order, pickup weekdays | `code` unique; prices integer piasters; weekdays are integers `0..6`; keep catalog-compatible identifiers. |
| `Subscription` | `id`, `customerId`, `packageId`, status, nullable current period start/end, request/cancellation fields, timestamps | One current subscription per customer in the current mock. Status is pending/active/expired/cancelled. Do not add payment status/fields to F2. |
| `SubscriptionEvent` | `id`, `subscriptionId`, `customerId`, event type, package ID, actor ID/name, created time | Append-only admin audit trail for activation, extension, change, cancellation, expiry, reactivation. |
| `Pickup` | `id`, human number, `customerId`, `packageId`, optional `subscriptionId`, status, date-only scheduled date, address/city snapshot, note, timestamps | Human number unique; customer and subscription ownership enforced. Use `PickupItem` children and status history. |
| `PickupItem` | `id`, `pickupId`, waste type, estimated kg, nullable actual kg | One stream per item; actual kg recorded at collection. |
| `PickupStatusHistory` | `id`, `pickupId`, nullable from state, to state, actor user/role/name, reason/note, timestamp | Append-only; the initial requested entry has `from = null`. |
| `PickupNote` | `id`, `pickupId`, `authorId`, text, created time | Internal note, append-only. |
| `Manifest` | `id`, unique manifest number, unique random verify code, `pickupId`, `customerId`, total kg, collected-by/time, created time | Created at collection from actual weights; number allocation uses a transactional per-year counter. |
| `ManifestItem` | `id`, `manifestId`, waste type, actual kg | Snapshot of collected weights; public DTO exposes only approved fields. |
| `Product` | `id`, unique SKU/slug, name, category, waste types, price piasters, stock, image references, optional specs/description, active/featured flags, timestamps | Price is integer piasters; stock decrement participates in the order transaction. |
| `Order` | `id`, order number/code, nullable `customerId`/`userId`, nullable guest contact snapshot, total piasters, status, delivery snapshot, notes, timestamps | Authenticated owner or guest contact; simulated checkout marker only, no actual payment data. |
| `OrderItem` | `id`, `orderId`, `productId`, SKU/name/unit-price snapshot, quantity | Snapshot keeps historic item label and price stable after catalog edits. |
| `OrderStatusHistory` | `id`, `orderId`, nullable from state, to state, actor, note, timestamp | Append-only transition history. |
| `Inquiry` | `id`, name, nullable facility, email, subject/message, type, status, handling actor/time, timestamps | Public submission creates `new`; no account required. Rate-limit public creation. |
| `InquiryNote` | `id`, `inquiryId`, `authorId`, text, created time | Admin-only, append-only. |
| `AdminSettings` | renewal window, cancellation settings, thresholds/operational values from the shared settings schema | One settings record; exact persisted settings need to follow the shared schema. |
| `Counter` | key, year, value | Existing Prisma seed model; use atomic updates for yearly manifest numbering and other human numbers if required. |

## Relationship sketch

```text
User 1──0..1 Customer 1──* Subscription *──1 Package
                     ├──* Pickup 1──* PickupItem
                     │          └──* PickupStatusHistory / PickupNote
                     │          └──0..1 Manifest 1──* ManifestItem
                     └──* Order 1──* OrderItem
                                  └──* OrderStatusHistory
Inquiry 1──* InquiryNote
Subscription 1──* SubscriptionEvent
```

## Persistence notes

- Align database column names and required/nullable behavior with the shared Zod schemas before migrations are generated.
- Use decimal-free integer piasters and decimal kg values with explicit precision/scale.
- Add unique constraints for user email, product SKU/slug, order number/code, manifest number/verification code, and the counter composite key.
- Use transactions for order stock updates, subscription transition + event write, pickup transition + history write, collection + manifest creation, and human number allocation.
- Model date-only pickup schedule fields as SQL `DATE`; store event times as UTC timestamps. Facility timezone remains an open question.
- Keep public manifest response as a projection/DTO rather than returning the full manifest/customer record.
