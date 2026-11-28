# B4 — pickup requests and scheduling

Branch: `codex/b4-pickups`, started from clean `main` at B3 commit `13111bd`.

The API now implements customer pickup lists, detail, requests and cancellation, plus administrator lists, detail, creation, confirmation, missed status, rescheduling, cancellation and append-only notes. The existing shared `transitionPickup` function decides every status change and creates history snapshots. The pickup row and status history are saved in one transaction.

An active subscription is required. Customer requests require a facility address, city, an allowed package weekday, and a future date. Administrator creation may use other weekdays but still respects the package weekly limit. The week starts on Saturday; all statuses except cancelled count toward the limit. Date-changing actions recheck the destination week. All writes for one customer lock that customer's database row before counting and inserting, so concurrent requests cannot both pass the weekly limit. The pickup number comes from an atomic `Counter` increment in the same transaction.

Verification: `npm run check:pickups --workspace @medwaste/server` creates disposable customer and administrator accounts, then checks pending-plan denial, two concurrent requests against a one-pickup plan, role guard, confirmation, rescheduling, customer cancellation and missed status. It removes only its temporary accounts and records. Audit triggers are disabled and restored within a locked cleanup transaction; a failed transaction rolls back the trigger state. Number counter gaps after a disposable check are expected and do not affect uniqueness.

Collection weights, completion and manifest issuance belong to B5. The client will switch from mock handlers to these server routes in B8.
