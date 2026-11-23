import { beforeEach, describe, expect, it } from 'vitest';
import { ROLES } from '@medwaste/shared';
import {
  collectPickup,
  completePickup,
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

const activeCustomer = { email: 'mariam@nileclinic.medwaste.test', password: DEMO_CUSTOMER_PASSWORD };
const adminCredentials = { email: DEMO_ADMIN_EMAIL, password: DEMO_ADMIN_PASSWORD };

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

  it('returns a typed unauthorized error for admin-only resources without a session', async () => {
    await expect(getAdminCustomers()).rejects.toMatchObject({ status: 401, code: 'UNAUTHORIZED' });
  });

  it('blocks pickup requests unless the subscription is active', async () => {
    await login({ email: 'omar@gardencity.medwaste.test', password: DEMO_CUSTOMER_PASSWORD });
    await expect(requestPickup({
      scheduledDate: '2026-12-03', items: [{ wasteType: 'sharps', estimatedKg: 1.2 }],
    })).rejects.toMatchObject({ status: 403, code: 'SUBSCRIPTION_REQUIRED' });
  });

  it('runs pickup lifecycle, creates a sequential manifest on collection, and exposes only public manifest data', async () => {
    await login(activeCustomer);
    const requested = await requestPickup({
      scheduledDate: '2026-12-06', items: [{ wasteType: 'infectious', estimatedKg: 2.5 }], note: 'Back entrance',
    });
    expect(requested.status).toBe('requested');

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
    expect(order.totalPiasters).toBe(product.pricePiasters);
    expect(mockDb.products[0]?.stock).toBe(stockBefore - 1);
  });

  it('accepts public inquiries without turning them into payment records', async () => {
    const inquiry = await createInquiry({ name: 'Leila Hassan', email: 'leila@clinic.test', message: 'Please share pickup details.' });
    expect(inquiry.status).toBe('new');
    expect(inquiry.facility).toBeNull();
  });
});
