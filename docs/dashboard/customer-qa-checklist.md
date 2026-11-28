# Customer dashboard QA checklist

Automated checks use Vitest, Testing Library, MSW, and vitest-axe. The viewport tests set `window.innerWidth`; JSDOM does not lay out the actual Tailwind CSS, so those tests verify rendering and accessibility at each configured width but cannot certify pixel-level horizontal overflow. The responsive table component's desktop table/mobile-card variants are checked in the DOM. A real-browser visual pass remains necessary before release.

Viewport values used: **360, 390, 768, 1024, 1280, 1536 px**.

| Customer page | Success / empty / error / loading coverage | 360 | 390 | 768 | 1024 | 1280 | 1536 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Overview | Success, empty, error, loading; subscription variants active, pending, none, expired, cancelled | State and axe checks | — | — | — | State and axe checks | — |
| Pickups list | Success, empty, error, loading | State and axe checks | — | — | — | State and axe checks | — |
| Pickup detail | Success, not found, error, loading | State and axe checks | — | — | — | State and axe checks | — |
| Request Pickup | Success, no available dates, error, loading | State and axe checks | — | — | — | State and axe checks | — |
| Orders list | Success, empty, error, loading | State and axe checks | Success and axe | Success and axe | Success and axe | State and axe checks | Success and axe |
| Order detail | Success, not found, error, loading | State and axe checks | — | — | — | State and axe checks | — |
| Subscription | Active, pending, none, expired, cancelled; empty, error, loading | State and axe checks | — | — | — | State and axe checks | — |
| Settings | Success, empty, error, loading; profile and password validation; password update success/failure | State and axe checks | Success and axe | Success and axe | Success and axe | State and axe checks | Success and axe |

## Interaction and content checks

- [x] Navigation title and current section remain aligned for order details; the Orders item stays active under `/app/orders/:id`.
- [x] Order list is newest-first, paginates eight items at a time, summarizes the first two item names, and computes the three requested statistics.
- [x] Unknown order IDs use the customer shell's in-shell Not Found treatment.
- [x] Order details show the status history, item price snapshots, total, and a profile-address fallback when the order has no saved address.
- [x] Settings uses the shared profile schema, enables Save only when dirty, focuses the error summary, and exposes password visibility controls with autocomplete values.
- [x] The main MSW journey covers a no-subscription customer making a pending plan request, an active customer requesting a pickup, and cancellation from pickup detail.
- [x] Axe runs on forced loading, empty, and error states at 360px and 1280px. Successful Orders and Settings views also run at all six widths above; other successful views use the widths recorded in the matrix.
- [x] No new payment, invoice, order-cancellation, or reorder UI was added.
- [ ] Real-browser visual and horizontal-overflow verification at all six viewport widths. JSDOM measurements do not establish this.
- [ ] Keyboard focus order and visible focus rings need a browser pass; automated checks cover error-summary focus, the pickup cancellation dialog, and drawer focus restoration already present in shell tests.

## Review notes

- The shared `phoneSchema` currently validates a trimmed string of 5–32 characters. It has no Egyptian-format rule or Egyptian-specific error message. Settings preserves the shared rule and does not add a new phone-number rule.
- Reorder is omitted because the existing cart drawer open state is local to the public layout; there is no shared action that can add an order and open the drawer together.
- The existing `docs/CONTENT_TODO.md` already tracks public-site licensed, certified, compliant, and signed-manifest claims. This task adds no new claims or TODO entries.
