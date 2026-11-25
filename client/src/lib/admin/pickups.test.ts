import { describe, expect, it } from 'vitest';
import type { Pickup } from '@medwaste/shared';
import {
  adminPickupStats, cairoDateTimeInputValue, cairoDateTimeToIso, cairoMonthRange, cairoWeekRange, filterAdminPickups, isOnOrAfterCairoToday,
  isOverdue, normalizeAdminPickupSearch, paginateAdminPickups, parseAdminPickupListState,
  sortAdminPickups, todayInCairo, type AdminPickupRowData,
} from './pickups';

const now = new Date('2026-11-24T10:00:00.000Z');

function pickup(id: string, status: Pickup['status'], scheduledDate: string, createdAt = `${scheduledDate}T08:00:00.000Z`, packageId = 'standard'): Pickup {
  return {
    id, number: `PU-2026-${id.padStart(4, '0')}`, customerId: `customer-${id}`, packageId,
    subscriptionId: null, status, scheduledDate, items: [{ id: `item-${id}`, wasteType: 'general', estimatedKg: 5, ...(status === 'completed' ? { actualKg: 4.5 } : {}) }],
    note: null, statusHistory: status === 'completed' ? [{ id: `history-${id}`, pickupId: id, from: 'collected', to: 'completed', actor: { id: 'admin', role: 'admin' }, actorName: 'Admin', actorRole: 'admin', reason: null, note: null, timestamp: createdAt }] : [],
    createdAt, updatedAt: createdAt,
  };
}

function row(id: string, status: Pickup['status'], date: string, createdAt?: string, facilityName = `Facility ${id}`, packageId = 'standard'): AdminPickupRowData {
  return { pickup: pickup(id, status, date, createdAt, packageId), facilityName, city: 'Cairo' };
}

describe('admin pickup date and list helpers', () => {
  it('uses the Cairo calendar date for injected timestamps', () => {
    expect(todayInCairo(new Date('2026-11-23T22:30:00.000Z'))).toBe('2026-11-24');
  });

  it('round-trips Cairo local collection times and rejects invalid datetime-local values', () => {
    const instant = new Date('2026-11-24T10:15:00.000Z');
    expect(cairoDateTimeToIso(cairoDateTimeInputValue(instant))).toBe(instant.toISOString());
    expect(cairoDateTimeToIso('2026-02-30T12:00')).toBeNull();
    expect(cairoDateTimeToIso('2026-11-24T24:00')).toBeNull();
    expect(cairoDateTimeToIso('2026-11-24T12:00:30')).toBeNull();
  });

  it('calculates Saturday-start weeks and Cairo months', () => {
    expect(cairoWeekRange(now)).toEqual({ start: '2026-11-21', endExclusive: '2026-11-28' });
    expect(cairoMonthRange(now)).toEqual({ start: '2026-11-01', endExclusive: '2026-12-01' });
  });

  it('defines overdue only for scheduled pickups before Cairo today', () => {
    expect(isOverdue(pickup('1', 'scheduled', '2026-11-23'), now)).toBe(true);
    expect(isOverdue(pickup('2', 'scheduled', '2026-11-24'), now)).toBe(false);
    expect(isOverdue(pickup('3', 'missed', '2026-11-20'), now)).toBe(false);
    expect(isOverdue(pickup('4', 'requested', '2026-11-20'), now)).toBe(false);
  });

  it('accepts dates on or after Cairo today', () => {
    expect(isOnOrAfterCairoToday('2026-11-24', now)).toBe(true);
    expect(isOnOrAfterCairoToday('2026-11-23', now)).toBe(false);
  });

  it('ignores invalid URL parameters and normalizes valid state', () => {
    expect(parseAdminPickupListState('?tab=bogus&date=tomorrow&package=unknown&page=-2&overdue=yes')).toEqual({
      tab: 'requested', query: '', date: '', packageCode: '', overdue: false, on: '', page: 1,
    });
    expect(parseAdminPickupListState('?package=custom').packageCode).toBe('custom');
    expect(normalizeAdminPickupSearch('?tab=scheduled&q=%20clinic%20&package=basic&page=2&bad=value')).toBe('tab=scheduled&q=clinic&package=basic&page=2');
    expect(parseAdminPickupListState('?on=2026-11-24').on).toBe('2026-11-24');
    expect(parseAdminPickupListState('?on=2026-02-30').on).toBe('');
    expect(normalizeAdminPickupSearch('?tab=all&on=2026-11-24')).toBe('tab=all&on=2026-11-24');
  });

  it('filters by stream of tab, query, date, package, and overdue', () => {
    const rows = [
      row('1', 'requested', '2026-11-24', undefined, 'Nile Clinic'),
      row('2', 'scheduled', '2026-11-23', undefined, 'Nile Clinic'),
      row('3', 'scheduled', '2026-11-25', undefined, 'Other Clinic', 'basic'),
      row('4', 'completed', '2026-11-22'),
    ];
    expect(filterAdminPickups(rows, { tab: 'scheduled', query: 'nile', date: '', packageCode: '', overdue: true }, now).map(({ pickup }) => pickup.id)).toEqual(['2']);
    expect(filterAdminPickups(rows, { tab: 'all', query: '', date: 'week', packageCode: '', overdue: false }, now)).toHaveLength(4);
    expect(filterAdminPickups(rows, { tab: 'all', query: '', date: 'today', packageCode: 'basic', overdue: false }, now).map(({ pickup }) => pickup.id)).toEqual([]);
    expect(filterAdminPickups(rows, { tab: 'all', query: '', date: '', packageCode: 'basic', overdue: false }, now).map(({ pickup }) => pickup.id)).toEqual(['3']);
    expect(filterAdminPickups(rows, { tab: 'all', query: '', date: '', packageCode: '', overdue: false, on: '2026-11-23' }, now).map(({ pickup }) => pickup.id)).toEqual(['2']);
  });

  it('sorts requested oldest first, scheduled dates ascending, other tabs newest first', () => {
    const rows = [row('3', 'requested', '2026-11-24', '2026-11-23T08:00:00.000Z'), row('1', 'requested', '2026-11-24', '2026-11-20T08:00:00.000Z'), row('2', 'scheduled', '2026-11-23')];
    expect(sortAdminPickups(rows.filter(({ pickup: p }) => p.status === 'requested'), 'requested').map(({ pickup: p }) => p.id)).toEqual(['1', '3']);
    expect(sortAdminPickups(rows, 'scheduled').map(({ pickup: p }) => p.id)).toEqual(['2', '1', '3']);
    expect(sortAdminPickups(rows, 'all').map(({ pickup: p }) => p.id)[0]).toBe('3');
  });

  it('computes the four stat values and actual kilograms from status history', () => {
    const pickups = [
      pickup('1', 'requested', '2026-11-25'),
      pickup('2', 'scheduled', '2026-11-23'),
      pickup('3', 'scheduled', '2026-11-25'),
      pickup('4', 'completed', '2026-11-10'),
      pickup('5', 'completed', '2026-10-25'),
    ];
    expect(adminPickupStats(pickups, now)).toEqual({ requested: 1, scheduledThisWeek: 2, overdue: 1, completedThisMonth: 1, completedKgThisMonth: 4.5 });
  });

  it('paginates at twelve rows and clamps the requested page', () => {
    expect(paginateAdminPickups(Array.from({ length: 25 }, (_, index) => index), 2)).toMatchObject({ page: 2, pageCount: 3, total: 25, start: 13, end: 24, rows: Array.from({ length: 12 }, (_, index) => index + 12) });
    expect(paginateAdminPickups([1], 8).page).toBe(1);
  });
});
