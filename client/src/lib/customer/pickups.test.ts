import { describe, expect, it } from 'vitest';
import type { PackageDTO, Pickup, PickupStatus, WasteType } from '@medwaste/shared';
import { buildPickupCalendarGrid, buildPickupTimeline, countPickupsByFilter, filterAndSortPickups, nextAvailablePickupDates, normalizedPickupListSearch, paginatePickups, parsePickupListState } from './pickups';

function makePickup(id: string, status: PickupStatus, scheduledDate: string, createdAt: string, wasteType: WasteType = 'infectious'): Pickup {
  const statusHistory = [{ id: `${id}-requested`, pickupId: id, from: null, to: 'requested' as const, actor: { id: 'customer-1', role: 'customer' as const }, actorName: 'Customer', actorRole: 'customer' as const, reason: null, note: null, timestamp: createdAt }];
  return {
    id, number: `PU-${id}`, customerId: 'customer-1', packageId: 'standard', subscriptionId: 'sub-1', status, scheduledDate,
    items: [{ id: `${id}-item`, wasteType, estimatedKg: 3 }], note: null, statusHistory,
    createdAt, updatedAt: createdAt,
  };
}

const plan: PackageDTO = {
  code: 'standard', name: 'Standard', pickupsPerWeek: 2, includedKgPerMonth: 100, priceMonthly: 2800,
  overagePricePerKg: 25, extraPickupPrice: 350, features: [], isPopular: false, sortOrder: 2, pickupWeekdays: [1, 4],
};

describe('customer pickup helpers', () => {
  const pickups = [
    makePickup('old', 'requested', '2026-12-01', '2026-11-01T10:00:00.000Z', 'sharps'),
    makePickup('new', 'scheduled', '2026-12-02', '2026-11-02T10:00:00.000Z', 'general'),
    makePickup('done', 'completed', '2026-11-04', '2026-11-03T10:00:00.000Z'),
    makePickup('cancelled', 'cancelled', '2026-11-05', '2026-11-04T10:00:00.000Z'),
    makePickup('missed', 'missed', '2026-11-06', '2026-11-05T10:00:00.000Z'),
  ];

  it('parses, normalizes, filters, counts, searches, sorts and paginates URL list state', () => {
    expect(parsePickupListState('?tab=invalid&q=%20PU-new%20&page=-1&keep=yes')).toEqual({ tab: 'all', query: 'PU-new', page: 1 });
    expect(normalizedPickupListSearch('?tab=all&q=%20&page=0&keep=yes')).toBe('keep=yes');
    expect(countPickupsByFilter(pickups, 'active')).toBe(2);
    expect(countPickupsByFilter(pickups, 'completed')).toBe(1);
    expect(countPickupsByFilter(pickups, 'closed')).toBe(2);
    expect(filterAndSortPickups(pickups, 'active', 'general').map(({ id }) => id)).toEqual(['new']);
    expect(filterAndSortPickups(pickups, 'all', '2026-12-01').map(({ id }) => id)).toEqual(['old']);
    const many = Array.from({ length: 19 }, (_, index) => makePickup(String(index), 'requested', '2026-12-01', `2026-11-${String(index + 1).padStart(2, '0')}T00:00:00.000Z`));
    const second = paginatePickups(many, 2, 8);
    expect(second).toMatchObject({ page: 2, pageCount: 3, total: 19, start: 9, end: 16 });
    expect(paginatePickups(many, 99, 8).page).toBe(3);
  });

  it('builds Saturday-first grids and finds future plan days within the Saturday-start weekly limit', () => {
    expect(buildPickupCalendarGrid(new Date('2026-11-01T00:00:00.000Z'))[0]).toEqual([
      null,
      { date: '2026-11-01', day: 1, weekday: 0 },
      { date: '2026-11-02', day: 2, weekday: 1 },
      { date: '2026-11-03', day: 3, weekday: 2 },
      { date: '2026-11-04', day: 4, weekday: 3 },
      { date: '2026-11-05', day: 5, weekday: 4 },
      { date: '2026-11-06', day: 6, weekday: 5 },
    ]);
    const occupied = makePickup('occupied', 'scheduled', '2026-11-30', '2026-11-10T00:00:00.000Z');
    const available = nextAvailablePickupDates(plan, [occupied], 'customer-1', '2026-11-29', 3);
    expect(available).toEqual(['2026-11-30', '2026-12-03', '2026-12-07']);
  });

  it('keeps reschedule and terminal events in the pickup timeline and marks the current state', () => {
    const base = makePickup('timeline', 'scheduled', '2026-12-03', '2026-11-01T10:00:00.000Z');
    const rescheduled: Pickup = {
      ...base,
      statusHistory: [...base.statusHistory,
        { id: 'scheduled', pickupId: base.id, from: 'requested', to: 'scheduled', actor: { id: 'admin', role: 'admin' }, actorName: 'Admin', actorRole: 'admin' as const, reason: null, note: null, timestamp: '2026-11-01T11:00:00.000Z' },
        { id: 'rescheduled', pickupId: base.id, from: 'scheduled', to: 'rescheduled', actor: { id: 'admin', role: 'admin' }, actorName: 'Admin', actorRole: 'admin' as const, reason: 'facility_unavailable', note: 'Facility unavailable', timestamp: '2026-11-02T11:00:00.000Z' },
      ],
    };
    const timeline = buildPickupTimeline(rescheduled);
    expect(timeline.items.map(({ label }) => label)).toContain('Rescheduled');
    expect(timeline.items.find(({ id }) => id === 'side-rescheduled-rescheduled')?.current).toBe(true);

    const cancelled = { ...rescheduled, status: 'cancelled' as const, statusHistory: [...rescheduled.statusHistory, { id: 'cancel', pickupId: base.id, from: 'scheduled' as const, to: 'cancelled' as const, actor: { id: 'customer', role: 'customer' as const }, actorName: 'Customer', actorRole: 'customer' as const, reason: null, note: null, timestamp: '2026-11-03T11:00:00.000Z' }] };
    expect(buildPickupTimeline(cancelled).items.at(-1)).toMatchObject({ label: 'Cancelled', state: 'cancelled', current: true });
  });
});
