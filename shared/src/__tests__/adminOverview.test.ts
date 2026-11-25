import { describe, expect, it } from 'vitest';
import type { AdminOverviewData, Customer, Inquiry, Manifest, Order, Package, Pickup, Product, Subscription, SubscriptionEvent } from '../index';
import { buildAdminOverview, deriveQuietAdminOverviewData, formatRelative, pickupCountLabel, todayInCairo } from '../adminOverview';

const now = new Date('2026-11-24T10:00:00.000Z');
const today = '2026-11-24';

function customer(id = 'customer-1'): Customer {
  return { id, userId: `user-${id}`, facilityName: `Facility ${id}`, contactName: 'Clinic Contact', email: `${id}@example.test`, phone: '+201000000000', address: null, city: 'Cairo', createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z' };
}

function plan(): Package {
  return { id: 'standard', code: 'standard', name: 'Standard', pickupsPerWeek: 2, includedKgPerMonth: 100, priceMonthlyPiasters: 100000, overagePricePerKgPiasters: 1, extraPickupPricePiasters: 1, features: [], isPopular: false, isActive: true, sortOrder: 1, pickupWeekdays: [6, 2] };
}

function subscription(id: string, status: Subscription['status'], currentPeriodEnd: string | null = null, requestedAt: string | null = null): Subscription {
  return { id, customerId: 'customer-1', packageId: 'standard', status, currentPeriodStart: status === 'pending' ? null : '2026-11-01T00:00:00.000Z', currentPeriodEnd, requestedAt, createdAt: '2026-11-01T00:00:00.000Z', updatedAt: '2026-11-01T00:00:00.000Z' };
}

function pickup(id: string, status: Pickup['status'], scheduledDate = today, createdAt = '2026-11-24T08:00:00.000Z', statusHistory: Pickup['statusHistory'] = []): Pickup {
  return { id, number: `PU-2026-${id.padStart(4, '0')}`, customerId: 'customer-1', packageId: 'standard', subscriptionId: null, status, scheduledDate, items: [{ id: `${id}-item`, wasteType: 'general', estimatedKg: 5, ...(['collected', 'completed'].includes(status) ? { actualKg: 4 } : {}) }], note: null, statusHistory, createdAt, updatedAt: createdAt };
}

function order(id: string, status: Order['status'], createdAt = '2026-11-24T08:00:00.000Z', statusHistory: Order['statusHistory'] = []): Order {
  return { id, number: `ORD-2026-${id.padStart(4, '0')}`, code: `OR-2026-${id.padStart(6, '0')}`, customerId: 'customer-1', items: [{ id: `${id}-item`, productId: 'product-1', sku: 'SKU-1', name: 'Supply', unitPricePiasters: 1000, quantity: 1 }], totalPiasters: 1000, status, shippingAddress: null, city: null, statusHistory, createdAt, updatedAt: createdAt };
}

function inquiry(id: string, status: Inquiry['status'], createdAt = '2026-11-24T08:00:00.000Z', extra: Partial<Inquiry> = {}): Inquiry {
  return { id, name: `Sender ${id}`, facility: 'Facility customer-1', email: 'customer-1@example.test', message: 'Please share service details.', status, handledBy: status === 'handled' ? 'admin-1' : null, ...(status === 'handled' ? { handledAt: createdAt, handledByName: 'Admin One' } : {}), createdAt, updatedAt: createdAt, ...extra };
}

function product(id: string, stock: number, isActive = true): Product {
  return { id, sku: id, name: `Product ${id}`, slug: id, category: 'tools', wasteTypes: ['general'], pricePiasters: 1000, stock, images: [], isActive, isFeatured: false, createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z' };
}

function data(overrides: Partial<AdminOverviewData> = {}): AdminOverviewData {
  return {
    customers: [customer()], subscriptions: [], packages: [plan()], pickups: [], products: [], orders: [], inquiries: [], subscriptionEvents: [], manifests: [],
    ...overrides,
  };
}

function pickupEvent(id: string, to: Pickup['status'], at: string, from: Pickup['status'] | null = null, actorRole: 'admin' | 'customer' = 'admin') {
  return { id: `history-${id}`, pickupId: id, from, to, actor: { id: `${actorRole}-1`, role: actorRole }, actorName: actorRole === 'admin' ? 'Admin One' : 'Clinic Contact', actorRole, reason: null, note: null, timestamp: at };
}

describe('shared admin overview model', () => {
  it('counts only operational pickups today and builds a Saturday-start week with injected time', () => {
    const pickups = [
      pickup('1', 'scheduled'), pickup('2', 'collected'), pickup('3', 'completed'),
      pickup('4', 'requested'), pickup('5', 'cancelled'), pickup('6', 'missed'),
      pickup('7', 'scheduled', '2026-11-21'), pickup('8', 'completed', '2026-11-27'),
    ];
    const model = buildAdminOverview(data({ pickups }), now);
    expect(model.counts).toMatchObject({ pickupsToday: 3, collectedToday: 2, leftToday: 1, awaitingConfirmation: 1 });
    expect(model.weekDays.map(({ date }) => date)).toEqual(['2026-11-21', '2026-11-22', '2026-11-23', today, '2026-11-25', '2026-11-26', '2026-11-27']);
    expect(model.weekDays[0]).toMatchObject({ date: '2026-11-21', count: 1, isToday: false });
    expect(model.weekDays[3]).toMatchObject({ date: today, count: 3, isToday: true });
    expect(todayInCairo(now)).toBe(today);
  });

  it('orders queues, caps returned rows at five, and preserves the full queue totals', () => {
    const requested = Array.from({ length: 6 }, (_, index) => pickup(String(index + 1), 'requested', '2026-11-25', `2026-11-${String(10 + index).padStart(2, '0')}T08:00:00.000Z`));
    const pending = Array.from({ length: 6 }, (_, index) => subscription(`pending-${index + 1}`, 'pending', null, `2026-11-${String(10 + index).padStart(2, '0')}T08:00:00.000Z`));
    const inquiries = Array.from({ length: 6 }, (_, index) => inquiry(`inq-${index + 1}`, 'new', `2026-11-${String(10 + index).padStart(2, '0')}T08:00:00.000Z`));
    const orders = Array.from({ length: 6 }, (_, index) => order(String(index + 1), 'placed', `2026-11-${String(10 + index).padStart(2, '0')}T08:00:00.000Z`));
    const model = buildAdminOverview(data({ pickups: requested, subscriptions: pending, inquiries, orders }), now);
    expect(model.queues.requestedPickups.total).toBe(6);
    expect(model.queues.requestedPickups.rows[0]).toMatchObject({ pickupId: '1' });
    expect(model.queues.pendingSubscriptions.total).toBe(6);
    expect(model.queues.pendingSubscriptions.rows[0]).toMatchObject({ subscriptionId: 'pending-1' });
    expect(model.queues.newInquiries.total).toBe(6);
    expect(model.queues.newInquiries.rows[0]).toMatchObject({ inquiryId: 'inq-6' });
    expect(model.queues.openOrders.total).toBe(6);
    expect(model.queues.openOrders.rows[0]).toMatchObject({ orderId: '1' });
    for (const queue of Object.values(model.queues)) expect(queue.rows).toHaveLength(5);
    expect(model.quietDay).toBe(false);
  });

  it('uses visible stock at the configured threshold and reports out-of-stock separately', () => {
    const products = [product('threshold', 10), product('empty', 0), product('available', 11), product('hidden', 0, false)];
    expect(buildAdminOverview(data({ products }), now).counts).toMatchObject({ lowStock: 2, outOfStock: 1 });
    expect(buildAdminOverview(data({ products }), now, { lowStockThreshold: 0, renewalWindowDays: 7 }).counts).toMatchObject({ lowStock: 1, outOfStock: 1 });
  });

  it('computes renewals from Cairo calendar dates and accepts future overview settings', () => {
    const subscriptions = [subscription('within', 'active', '2026-12-01T00:00:00.000Z'), subscription('outside', 'active', '2026-12-02T00:00:00.000Z')];
    expect(buildAdminOverview(data({ subscriptions }), now).counts.renewalsDue).toBe(1);
    expect(buildAdminOverview(data({ subscriptions }), now, { lowStockThreshold: 10, renewalWindowDays: 8 }).counts.renewalsDue).toBe(2);
  });

  it('merges admin history newest-first, links collected manifests, and excludes customer-originated events', () => {
    const pickups = [pickup('1', 'completed', today, '2026-11-24T08:00:00.000Z', [
      pickupEvent('1', 'scheduled', '2026-11-24T09:00:00.000Z', 'requested'),
      pickupEvent('1', 'collected', '2026-11-24T11:00:00.000Z', 'scheduled'),
      pickupEvent('1', 'completed', '2026-11-24T12:00:00.000Z', 'collected', 'customer'),
    ])];
    const orders = [order('1', 'delivered', '2026-11-24T08:00:00.000Z', [
      { id: 'placed-customer', orderId: '1', from: null, to: 'placed', actor: { id: 'customer-1', role: 'customer' }, actorName: 'Clinic Contact', note: null, timestamp: '2026-11-24T08:00:00.000Z' },
      { id: 'delivered-admin', orderId: '1', from: 'confirmed', to: 'delivered', actor: { id: 'admin-1', role: 'admin' }, actorName: 'Samira', note: null, timestamp: '2026-11-24T13:00:00.000Z' },
    ])];
    const subscriptionEvents: SubscriptionEvent[] = Array.from({ length: 5 }, (_, index) => ({ id: `event-${index}`, subscriptionId: 'sub-1', customerId: 'customer-1', type: 'extended', packageId: 'standard', actorId: 'admin-1', actorName: 'Omar', createdAt: `2026-11-24T1${4 + index}:00:00.000Z` }));
    const inquiries = [inquiry('handled', 'handled', '2026-11-24T09:30:00.000Z')];
    const manifests: Manifest[] = [{ id: 'manifest-1', manifestNumber: 'MW-2026-000001', verifyCode: 'a-very-long-verify-code', pickupId: '1', customerId: 'customer-1', items: [{ id: 'manifest-item', wasteType: 'general', actualKg: 4 }], totalKg: 4, collectedAt: '2026-11-24T11:00:00.000Z', createdAt: '2026-11-24T11:00:00.000Z' }];
    const model = buildAdminOverview(data({ pickups, orders, subscriptionEvents, inquiries, manifests }), now);
    expect(model.recentActivity).toHaveLength(8);
    expect(model.recentActivity[0]).toMatchObject({ type: 'subscription_extended', actorName: 'Omar' });
    expect(model.recentActivity).toEqual(expect.arrayContaining([
      expect.objectContaining({ type: 'pickup_collected', pickupNumber: 'PU-2026-0001', actualKg: 4, manifestNumber: 'MW-2026-000001' }),
      expect.objectContaining({ type: 'order_delivered', actorName: 'Samira' }),
      expect.objectContaining({ type: 'inquiry_handled', actorName: 'Admin One' }),
    ]));
    expect(model.recentActivity.some(({ actorName }) => actorName === 'Clinic Contact')).toBe(false);
  });

  it('derives a quiet scenario from busy data without mutating the source and clears all queues', () => {
    const busy = data({
      pickups: [pickup('1', 'requested', '2026-11-25')],
      subscriptions: [subscription('pending-1', 'pending')],
      inquiries: [inquiry('inq-1', 'new')],
      orders: [order('1', 'placed')],
    });
    const quiet = deriveQuietAdminOverviewData(busy, now);
    expect(busy.pickups[0]?.status).toBe('requested');
    expect(busy.subscriptions[0]?.status).toBe('pending');
    const model = buildAdminOverview(quiet, now);
    expect(model.quietDay).toBe(true);
    expect(Object.values(model.queues).map(({ total }) => total)).toEqual([0, 0, 0, 0]);
  });

  it('formats relative times and pickup counts with injected now', () => {
    expect(formatRelative('2026-11-24T09:59:30.000Z', now)).toBe('just now');
    expect(formatRelative('2026-11-24T09:48:00.000Z', now)).toBe('12m ago');
    expect(formatRelative('2026-11-24T07:00:00.000Z', now)).toBe('3h ago');
    expect(formatRelative('2026-11-23T10:00:00.000Z', now)).toBe('Yesterday');
    expect(formatRelative('2026-11-20T10:00:00.000Z', now)).toBe('20 Nov');
    expect(pickupCountLabel(1)).toBe('1 pickup');
    expect(pickupCountLabel(2)).toBe('2 pickups');
  });
});
