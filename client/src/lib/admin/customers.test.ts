import { describe, expect, it } from 'vitest';
import type { Customer, PackageDTO, Pickup, Subscription } from '@medwaste/shared';
import { packages } from '../../content/packages';
import { buildCustomerRows, customerRowsToCsv, filterCustomerRows, normalizeCustomerSearch, paginateCustomerRows, parseCustomerListState, sortCustomerRows } from './customers';

const now = new Date('2026-11-25T10:00:00.000Z');
const plan = packages.find(({ code }) => code === 'basic') as PackageDTO;

function makeCustomer(id: string, facilityName = id): Customer {
  return { id, userId: `user-${id}`, facilityName, contactName: `Contact ${id}`, email: `${id}@example.test`, phone: '+201000000000', address: null, city: 'Cairo', createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z' };
}

function makeSubscription(id: string, status: Subscription['status'], endDate = '2026-12-25'): Subscription {
  return { id: `sub-${id}`, customerId: id, packageId: 'basic', status, currentPeriodStart: '2026-11-01T00:00:00.000Z', currentPeriodEnd: `${endDate}T00:00:00.000Z`, requestedAt: status === 'pending' ? '2026-11-20T00:00:00.000Z' : null, createdAt: '2026-11-01T00:00:00.000Z', updatedAt: '2026-11-01T00:00:00.000Z' };
}

function makePickup(id: string, customerId: string, status: Pickup['status'], scheduledDate: string, createdAt: string, actualKg?: number): Pickup {
  const history = [{ id: `h-${id}`, pickupId: id, from: status === 'completed' ? 'scheduled' as const : null, to: status === 'completed' ? 'collected' as const : 'requested' as const, actor: { id: 'admin', role: 'admin' as const }, actorName: 'Admin', actorRole: 'admin' as const, reason: null, note: null, timestamp: createdAt }];
  return { id, number: 'PU-2026-0001', customerId, packageId: 'basic', subscriptionId: `sub-${customerId}`, status, scheduledDate, items: [{ id: `item-${id}`, wasteType: 'general', estimatedKg: actualKg ?? 2, ...(actualKg === undefined ? {} : { actualKg }) }], note: null, statusHistory: history, createdAt, updatedAt: createdAt };
}

describe('admin customer view model', () => {
  it('includes today and day seven in the renewal view, and excludes day eight and yesterday', () => {
    const customers = ['today', 'seven', 'eight', 'yesterday'].map((id) => makeCustomer(id));
    const subscriptions = [makeSubscription('today', 'active', '2026-11-25'), makeSubscription('seven', 'active', '2026-12-02'), makeSubscription('eight', 'active', '2026-12-03'), makeSubscription('yesterday', 'active', '2026-11-24')];
    const rows = buildCustomerRows(customers, subscriptions, [plan], [], now);
    expect(rows.map(({ customer, renewalDays }) => [customer.id, renewalDays])).toEqual([
      ['eight', null], ['seven', 7], ['today', 0], ['yesterday', null],
    ]);
    expect(sortCustomerRows(filterCustomerRows(rows, { query: '', status: '', packageId: '', pill: 'renewing', page: 1 }), 'renewing').map(({ customer }) => customer.id)).toEqual(['today', 'seven']);
  });

  it('uses period actuals, leaves pending and no-subscription usage empty, and selects next and last pickups', () => {
    const customers = [makeCustomer('c-active'), makeCustomer('c-pending'), makeCustomer('c-none')];
    const subscriptions = [makeSubscription('c-active', 'active'), makeSubscription('c-pending', 'pending', '2026-12-25')];
    const pickups = [
      makePickup('later', 'c-active', 'scheduled', '2026-11-30', '2026-11-05T00:00:00.000Z'),
      makePickup('earlier', 'c-active', 'requested', '2026-11-27', '2026-11-06T00:00:00.000Z'),
      makePickup('past', 'c-active', 'scheduled', '2026-11-24', '2026-11-07T00:00:00.000Z'),
      makePickup('period-start', 'c-active', 'completed', '2026-11-01', '2026-11-01T00:00:00.000Z', 3),
      makePickup('collection-old', 'c-active', 'completed', '2026-11-10', '2026-11-10T10:00:00.000Z', 20),
      makePickup('collection-new', 'c-active', 'completed', '2026-11-20', '2026-11-20T10:00:00.000Z', 25),
      makePickup('period-end', 'c-active', 'completed', '2026-12-25', '2026-12-25T00:00:00.000Z', 100),
    ];
    const rows = buildCustomerRows(customers, subscriptions, [plan], pickups, now);
    const active = rows.find(({ customer }) => customer.id === 'c-active')!;
    expect(active.usageKg).toBe(48);
    expect(active.nextPickup?.id).toBe('earlier');
    expect(active.lastPickup?.id).toBe('period-end');
    expect(rows.find(({ customer }) => customer.id === 'c-pending')?.usageKg).toBeNull();
    expect(rows.find(({ customer }) => customer.id === 'c-none')).toMatchObject({ status: 'none', usageKg: null, subscription: null, plan: null });
  });

  it('parses only supported URL filters, normalizes invalid values, and paginates ten at a time', () => {
    expect(parseCustomerListState('?q=%20Nile%20&status=unknown&package=not-a-plan&pill=nope&page=-1')).toEqual({ query: 'Nile', status: '', packageId: '', pill: '', page: 1 });
    expect(normalizeCustomerSearch('?q=%20Nile%20&status=unknown&package=not-a-plan&pill=nope&page=-1')).toBe('q=Nile');
    expect(parseCustomerListState('?status=pending&package=basic&pill=renewing&page=2', ['basic'])).toEqual({ query: '', status: 'pending', packageId: 'basic', pill: 'renewing', page: 2 });
    expect(paginateCustomerRows(Array.from({ length: 22 }, (_, index) => index), 2)).toMatchObject({ rows: [10, 11, 12, 13, 14, 15, 16, 17, 18, 19], page: 2, pageCount: 3, total: 22, start: 11, end: 20 });
  });

  it('exports quoted cells, prefixes formula-like values and includes a UTF-8 BOM', () => {
    const rows = buildCustomerRows([makeCustomer('csv', '=HYPERLINK("https://invalid")'), makeCustomer('outside', 'Other Facility')], [], [plan], [], now);
    rows.find(({ customer }) => customer.id === 'csv')!.customer.city = 'City, "West"';
    const filtered = filterCustomerRows(rows, { query: 'csv', status: '', packageId: '', pill: '', page: 1 });
    const csv = customerRowsToCsv(filtered);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('"\'=HYPERLINK(""https://invalid"")"');
    expect(csv).toContain('"City, ""West"""');
    expect(csv).not.toContain('Other Facility');
  });
});
