import { describe, expect, it } from 'vitest';
import {
  WEEK_START,
  canRequestPickup,
  collectPickupInputSchema,
  countPickupsInWeek,
  createAdminPickupInputSchema,
  isAllowedPickupDate,
  nextManifestNumber,
  transitionPickup,
  type Package,
  type Pickup,
  type PickupStatus,
  type Subscription,
} from '../index.js';

const timestamp = '2026-11-21T10:00:00.000Z';
const basicPackage: Package = {
  id: 'basic', code: 'basic', name: 'Basic', pickupsPerWeek: 2, includedKgPerMonth: 40,
  priceMonthlyPiasters: 145000, overagePricePerKgPiasters: 2500, extraPickupPricePiasters: 35000,
  features: [], isPopular: false, isActive: true, sortOrder: 1, pickupWeekdays: [6, 2],
};

function pickup(status: PickupStatus = 'requested', scheduledDate = '2026-11-21'): Pickup {
  return {
    id: 'pickup-1', number: 'PU-2026-0001', customerId: 'customer-1', packageId: 'basic', subscriptionId: 'sub-1', status,
    scheduledDate, items: [{ id: 'item-1', wasteType: 'infectious', estimatedKg: 2.5 }], note: null,
    statusHistory: [], createdAt: timestamp, updatedAt: timestamp,
  };
}

function subscription(status: Subscription['status']): Subscription {
  return { id: 'sub-1', customerId: 'customer-1', packageId: 'basic', status, currentPeriodStart: timestamp, currentPeriodEnd: '2026-12-21T10:00:00.000Z', createdAt: timestamp, updatedAt: timestamp };
}

describe('shared pickup contracts and lifecycle', () => {
  it('uses Saturday as the first weekday of a pickup week', () => {
    expect(WEEK_START).toBe(6);
    expect(isAllowedPickupDate(basicPackage, '2026-11-21')).toBe(true); // Saturday
    expect(isAllowedPickupDate(basicPackage, '2026-11-24')).toBe(true); // Tuesday
    expect(isAllowedPickupDate(basicPackage, '2026-11-23')).toBe(false); // Monday
    expect(isAllowedPickupDate(basicPackage, '2026-02-30')).toBe(false);
  });

  it('permits pickup requests only for active subscriptions', () => {
    expect(canRequestPickup(subscription('active'))).toBe(true);
    expect(canRequestPickup(subscription('pending'))).toBe(false);
    expect(canRequestPickup(subscription('expired'))).toBe(false);
    expect(canRequestPickup(subscription('cancelled'))).toBe(false);
    expect(canRequestPickup(null)).toBe(false);
  });

  it('allows the admin lifecycle requested → scheduled → collected → completed and writes each history row', () => {
    const admin = { id: 'admin-1', role: 'admin' as const };
    const scheduled = transitionPickup(pickup(), 'schedule', admin, { note: 'Route assigned' }, new Date(timestamp));
    expect(scheduled.ok).toBe(true);
    if (!scheduled.ok) return;
    expect(scheduled.pickup.status).toBe('scheduled');
    expect(scheduled.pickup.statusHistory.at(-1)).toMatchObject({ from: 'requested', to: 'scheduled', actor: admin, actorName: 'Admin', actorRole: 'admin', note: 'Route assigned', timestamp });

    const collected = transitionPickup(scheduled.pickup, 'collect', admin, {
      items: [{ wasteType: 'infectious', actualKg: 2.1 }],
    }, new Date(timestamp));
    expect(collected.ok).toBe(true);
    if (!collected.ok) return;
    expect(collected.pickup.status).toBe('collected');
    expect(collected.pickup.items[0]?.actualKg).toBe(2.1);
    expect(collected.pickup.statusHistory.at(-1)?.to).toBe('collected');

    const completed = transitionPickup(collected.pickup, 'complete', admin, {}, new Date(timestamp));
    expect(completed.ok).toBe(true);
    if (!completed.ok) return;
    expect(completed.pickup.status).toBe('completed');
    expect(completed.pickup.statusHistory.at(-1)).toMatchObject({ from: 'collected', to: 'completed' });
  });

  it('requires recorded weights and accepts only the streams included in a collection', () => {
    const admin = { id: 'admin-1', role: 'admin' as const };
    expect(transitionPickup(pickup('scheduled'), 'collect', admin).ok).toBe(false);
    const removed = transitionPickup(pickup('scheduled'), 'collect', admin, { items: [{ wasteType: 'sharps', actualKg: 1 }] });
    expect(removed.ok).toBe(true);
    if (removed.ok) expect(removed.pickup.items).toEqual([expect.objectContaining({ wasteType: 'sharps', estimatedKg: 0, actualKg: 1 })]);
    expect(transitionPickup(pickup('scheduled'), 'collect', admin, { items: [{ wasteType: 'infectious', actualKg: 1 }] }).ok).toBe(true);
  });

  it('accepts additional recorded streams while retaining each requested stream', () => {
    const admin = { id: 'admin-1', role: 'admin' as const };
    const scheduled = pickup('scheduled');
    const result = transitionPickup(scheduled, 'collect', admin, { items: [
      { wasteType: 'infectious', actualKg: 2.1 }, { wasteType: 'chemical', actualKg: 0.5 },
    ] }, new Date(timestamp));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.pickup.items).toEqual([
      expect.objectContaining({ wasteType: 'infectious', estimatedKg: 2.5, actualKg: 2.1 }),
      expect.objectContaining({ wasteType: 'chemical', estimatedKg: 0, actualKg: 0.5 }),
    ]);
    expect(collectPickupInputSchema.safeParse({ items: [{ wasteType: 'infectious', actualKg: 2 }, { wasteType: 'infectious', actualKg: 1 }] }).success).toBe(false);
    expect(collectPickupInputSchema.safeParse({ items: [{ wasteType: 'infectious', actualKg: 5001 }] }).success).toBe(false);
  });

  it('validates the expanded admin-create payload and defaults confirmation off', () => {
    const parsed = createAdminPickupInputSchema.parse({
      customerId: 'customer-1', scheduledDate: '2026-11-21', items: [{ wasteType: 'sharps', estimatedKg: 1 }],
      address: '1 Clinic St', city: 'Cairo',
    });
    expect(parsed.confirmed).toBe(false);
    expect(createAdminPickupInputSchema.safeParse({ ...parsed, items: [parsed.items[0]!, parsed.items[0]!] }).success).toBe(false);
  });

  it('allows customer cancellation only while requested or scheduled', () => {
    const customer = { id: 'customer-user-1', role: 'customer' as const };
    for (const status of ['requested', 'scheduled'] as const) {
      const result = transitionPickup(pickup(status), 'cancel', customer);
      expect(result.ok).toBe(true);
      if (result.ok) expect(result.pickup.statusHistory.at(-1)).toMatchObject({ from: status, to: 'cancelled', actor: customer });
    }
    expect(transitionPickup(pickup('collected'), 'cancel', customer).ok).toBe(false);
    expect(transitionPickup(pickup(), 'schedule', customer).ok).toBe(false);
  });

  it('restricts admin actions to allowed states and records missed and rescheduled side states', () => {
    const admin = { id: 'admin-1', role: 'admin' as const };
    const missed = transitionPickup(pickup('scheduled'), 'miss', admin, { note: 'No access' }, new Date(timestamp));
    expect(missed.ok).toBe(true);
    if (!missed.ok) return;
    expect(missed.pickup.status).toBe('missed');
    expect(missed.historyEntries).toHaveLength(1);
    const rescheduled = transitionPickup(missed.pickup, 'reschedule', admin, { scheduledDate: '2026-11-24', note: 'New collection date' }, new Date(timestamp));
    expect(rescheduled.ok).toBe(true);
    if (!rescheduled.ok) return;
    expect(rescheduled.pickup.status).toBe('scheduled');
    expect(rescheduled.pickup.scheduledDate).toBe('2026-11-24');
    expect(rescheduled.historyEntries.map(({ from, to }) => [from, to])).toEqual([['missed', 'rescheduled'], ['rescheduled', 'scheduled']]);
    expect(transitionPickup(pickup('completed'), 'reschedule', admin, { scheduledDate: '2026-11-24' }).ok).toBe(false);
    expect(transitionPickup(pickup(), 'complete', admin).ok).toBe(false);
  });

  it('counts non-cancelled pickups only in the Saturday-start week containing the requested date', () => {
    const pickups = [
      pickup('requested', '2026-11-21'),
      { ...pickup('missed', '2026-11-25'), id: 'pickup-2' },
      { ...pickup('cancelled', '2026-11-26'), id: 'pickup-3' },
      { ...pickup('scheduled', '2026-11-28'), id: 'pickup-4' },
      { ...pickup('scheduled', '2026-11-27'), id: 'pickup-5', customerId: 'customer-2' },
    ];
    expect(countPickupsInWeek(pickups, 'customer-1', '2026-11-27')).toBe(2);
    expect(countPickupsInWeek(pickups, 'customer-1', '2026-11-28')).toBe(1);
    expect(countPickupsInWeek(pickups, 'customer-1', 'invalid')).toBe(0);
  });

  it('creates sequential annual manifest numbers', () => {
    expect(nextManifestNumber(0, 2026)).toBe('MW-2026-000001');
    expect(nextManifestNumber(40, 2026)).toBe('MW-2026-000041');
    expect(() => nextManifestNumber(-1, 2026)).toThrow(RangeError);
    expect(() => nextManifestNumber(999999, 2026)).toThrow(RangeError);
  });
});
