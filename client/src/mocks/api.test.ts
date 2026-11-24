import { beforeEach, describe, expect, it } from 'vitest';
import { ROLES } from '@medwaste/shared';
import {
  collectPickup,
  completePickup,
  activateSubscription as activateSubscriptionApi,
  changePassword,
  createInquiry,
  createOrder,
  getAdminCustomers,
  getAdminManifests,
  getCurrentUser,
  getPackages,
  getProducts,
  login,
  requestPickup,
  schedulePickup,
  setAuthToken,
  verifyManifest,
} from '../lib/api';
import { mockDb, DEMO_ADMIN_EMAIL, DEMO_ADMIN_PASSWORD, DEMO_CUSTOMER_PASSWORD } from './db';
import { resetMockApi } from './handlers';
import { activateSubscription as activateSubscriptionRecord } from './subscriptionActivation';

const activeCustomer = { email: 'mariam@nileclinic.medwaste.test', password: DEMO_CUSTOMER_PASSWORD };
const adminCredentials = { email: DEMO_ADMIN_EMAIL, password: DEMO_ADMIN_PASSWORD };

function allowedDateAfter(weekday: number, extraWeeks = 0): string {
  const date = new Date();
  const daysAhead = (weekday - date.getDay() + 7) % 7 || 7;
  date.setDate(date.getDate() + daysAhead + extraWeeks * 7);
  return date.toISOString().slice(0, 10);
}

describe('MSW contract API', () => {
  beforeEach(() => {
    resetMockApi();
    setAuthToken(null);
  });

  it('exposes only customer and admin roles and validates public catalogs at the typed boundary', async () => {
    expect(ROLES).toEqual(['customer', 'admin']);
    const packages = await getPackages();
    const products = await getProducts({ featured: true, limit: 2 });
    expect(packages[0]).toMatchObject({ code: 'basic', priceMonthly: 1450 });
    expect(products).toHaveLength(2);
    expect(products[0]?.price).toBeGreaterThan(0);
  });

  it('registers customer accounts only and returns an authenticated current user', async () => {
    const session = await import('../lib/api').then(({ register }) => register({
      facilityName: 'New Clinic', contactName: 'Nour Ali', email: 'NOUR@newclinic.test',
      phone: '+201234567890', password: 'ClinicPass123',
    }));
    expect(session.user.role).toBe('customer');
    expect(session.user.email).toBe('nour@newclinic.test');
    await expect(getCurrentUser()).resolves.toMatchObject({ id: session.user.id, role: 'customer' });
  });

  it('changes the signed-in user password through the typed mock endpoint and preserves the session on a wrong current password', async () => {
    await login(activeCustomer);
    await expect(changePassword({ currentPassword: 'wrong-password', newPassword: 'UpdatedDemo123!' }))
      .rejects.toMatchObject({ status: 401, code: 'INVALID_CREDENTIALS' });
    await expect(getCurrentUser()).resolves.toMatchObject({ email: activeCustomer.email });

    await expect(changePassword({ currentPassword: activeCustomer.password, newPassword: 'UpdatedDemo123!' }))
      .resolves.toEqual({ changed: true });
    setAuthToken(null);
    await expect(login({ email: activeCustomer.email, password: activeCustomer.password })).rejects.toMatchObject({ status: 401 });
    await expect(login({ email: activeCustomer.email, password: 'UpdatedDemo123!' })).resolves.toMatchObject({ user: { email: activeCustomer.email } });
  });

  it('requires an authenticated user before changing a password', async () => {
    await expect(changePassword({ currentPassword: 'anything', newPassword: 'UpdatedDemo123!' }))
      .rejects.toMatchObject({ status: 401, code: 'UNAUTHORIZED' });
  });

  it('returns a typed unauthorized error for admin-only resources without a session', async () => {
    await expect(getAdminCustomers()).rejects.toMatchObject({ status: 401, code: 'UNAUTHORIZED' });
  });

  it('blocks pickup requests unless the subscription is active', async () => {
    await login({ email: 'omar@gardencity.medwaste.test', password: DEMO_CUSTOMER_PASSWORD });
    await expect(requestPickup({
      scheduledDate: '2026-12-03', items: [{ wasteType: 'sharps', estimatedKg: 1.2 }],
    })).rejects.toMatchObject({ status: 403, code: 'SUBSCRIPTION_REQUIRED' });
  });

  it('keeps plan requests pending until the admin activates them through the shared activation point', async () => {
    const customer = mockDb.customers.find(({ email }) => email === 'omar@gardencity.medwaste.test')!;
    const pending = mockDb.subscriptions.find(({ customerId }) => customerId === customer.id)!;
    expect(pending.status).toBe('pending');

    await login(adminCredentials);
    const currentPeriodStart = new Date().toISOString();
    const currentPeriodEnd = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
    await expect(activateSubscriptionApi(customer.id, { currentPeriodStart, currentPeriodEnd }))
      .resolves.toMatchObject({ id: pending.id, status: 'active', currentPeriodStart, currentPeriodEnd });
    expect(mockDb.subscriptions.find(({ id }) => id === pending.id)?.status).toBe('active');
  });

  it('does not activate a subscription from a payment source before checkout is implemented', () => {
    const pending = mockDb.subscriptions.find(({ status }) => status === 'pending')!;
    expect(() => activateSubscriptionRecord(pending.id, 'payment', { currentPeriodEnd: new Date().toISOString() }))
      .toThrow('Payment-based subscription activation is not implemented.');
    expect(mockDb.subscriptions.find(({ id }) => id === pending.id)?.status).toBe('pending');
  });

  it('seeds a live active customer dashboard and validates pickup/order display numbers', async () => {
    await login(activeCustomer);
    const pickups = await import('../lib/api').then(({ getCustomerPickups }) => getCustomerPickups());
    const manifests = await import('../lib/api').then(({ getCustomerManifests }) => getCustomerManifests());
    const orders = await import('../lib/api').then(({ getCustomerOrders }) => getCustomerOrders());
    expect(pickups.filter(({ status }) => status === 'completed').map(({ number }) => number)).toEqual(expect.arrayContaining([
      expect.stringMatching(/^PU-\d{4}-\d{4}$/),
    ]));
    expect(manifests).toHaveLength(3);
    expect(orders).toHaveLength(2);
    expect(orders.map(({ number }) => number)).toEqual(expect.arrayContaining([
      expect.stringMatching(/^ORD-\d{4}-\d{4}$/),
    ]));
  });

  it('runs pickup lifecycle, creates a sequential manifest on collection, and exposes only public manifest data', async () => {
    await login(activeCustomer);
    const requested = await requestPickup({
      scheduledDate: allowedDateAfter(1, 1), items: [{ wasteType: 'infectious', estimatedKg: 2.5 }], note: 'Back entrance',
    });
    expect(requested.status).toBe('requested');
    expect(requested.number).toMatch(/^PU-\d{4}-\d{4}$/);

    await login(adminCredentials);
    const scheduled = await schedulePickup(requested.id, { scheduledDate: requested.scheduledDate });
    expect(scheduled.status).toBe('scheduled');
    const collected = await collectPickup(requested.id, { items: [{ wasteType: 'infectious', actualKg: 2.2 }] });
    expect(collected.status).toBe('collected');
    const completed = await completePickup(requested.id);
    expect(completed.status).toBe('completed');

    const manifests = await getAdminManifests();
    const manifest = manifests.find(({ pickupId }) => pickupId === requested.id);
    expect(manifest?.manifestNumber).toMatch(/^MW-\d{4}-\d{6}$/);
    expect(manifest?.items[0]?.actualKg).toBe(2.2);
    const publicRecord = await verifyManifest(manifest!.verifyCode);
    expect(publicRecord).toMatchObject({ manifestNumber: manifest!.manifestNumber, totalKg: 2.2 });
    expect(publicRecord).not.toHaveProperty('customerId');
    expect(publicRecord).not.toHaveProperty('verifyCode');
  });

  it('rejects invalid order stock without mutating inventory and accepts available stock', async () => {
    await login(activeCustomer);
    const product = mockDb.products[0]!;
    const stockBefore = product.stock;
    await expect(createOrder({
      items: [{ productId: product.id, quantity: stockBefore + 1 }],
      shippingAddress: '12 Tahrir Street', city: 'Cairo',
    })).rejects.toMatchObject({ status: 409, code: 'VALIDATION_ERROR' });
    expect(mockDb.products[0]?.stock).toBe(stockBefore);

    const order = await createOrder({
      items: [{ productId: product.id, quantity: 1 }],
      shippingAddress: '12 Tahrir Street', city: 'Cairo',
    });
    expect(order.status).toBe('placed');
    expect(order.number).toMatch(/^ORD-\d{4}-\d{4}$/);
    expect(order.totalPiasters).toBe(product.pricePiasters);
    expect(mockDb.products[0]?.stock).toBe(stockBefore - 1);
  });

  it('accepts public inquiries without turning them into payment records', async () => {
    const inquiry = await createInquiry({ name: 'Leila Hassan', email: 'leila@clinic.test', message: 'Please share pickup details.' });
    expect(inquiry.status).toBe('new');
    expect(inquiry.facility).toBeNull();
  });
});
