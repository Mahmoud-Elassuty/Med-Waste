import { beforeEach, describe, expect, it } from 'vitest';
import { LOW_STOCK_THRESHOLD, RENEWAL_WINDOW_DAYS, applyAdminPackagePatch, isLowStock, type AdminPackagePatchInput } from '@medwaste/shared';
import { filterAdminProducts } from '../lib/admin/shop';
import { api, createAdminInquiryNote, getAdminInquiryNotes, getAdminPackages, getAdminSettings, getAdminOverview, getCustomerSettings, getPackages, login, setAuthToken, updateAdminAccount, updateAdminPackage, updateAdminSettings, updateInquiryStatus } from '../lib/api';
import { DEMO_ADMIN_EMAIL, DEMO_ADMIN_PASSWORD, DEMO_CUSTOMER_PASSWORD, mockDb } from './db';
import { resetMockApi } from './handlers';

const admin = { email: DEMO_ADMIN_EMAIL, password: DEMO_ADMIN_PASSWORD };
const customer = { email: 'mariam@nileclinic.medwaste.test', password: DEMO_CUSTOMER_PASSWORD };
beforeEach(() => { resetMockApi(); setAuthToken(null); });

describe('admin inquiry, package, and settings APIs', () => {
  it.each(['anonymous', 'customer'] as const)('protects every new admin endpoint from %s access', async (role) => {
    if (role === 'customer') await login(customer);
    const expectedStatus = role === 'customer' ? 403 : 401;
    for (const [path, method, body] of [
      ['/admin/packages', 'GET'], ['/admin/packages/standard', 'PATCH', { isActive: false }],
      ['/admin/settings', 'GET'], ['/admin/settings', 'PUT', { lowStockThreshold: 10, renewalWindowDays: 7 }],
      ['/admin/account', 'PATCH', { name: 'Admin' }], ['/admin/inquiries/inquiry-demo-1/notes', 'GET'],
      ['/admin/inquiries/inquiry-demo-1/notes', 'POST', { text: 'Private note' }],
    ] as const) {
      await expect(api(path, { method, ...(body ? { body: JSON.stringify(body) } : {}) })).rejects.toMatchObject({ status: expectedStatus });
    }
  });

  it('keeps internal inquiry notes in an admin-only entity and updates inquiry status fields', async () => {
    await login(admin);
    const note = await createAdminInquiryNote('inquiry-demo-1', { text: 'Follow up during the next review.' });
    expect(note).toMatchObject({ inquiryId: 'inquiry-demo-1', authorName: 'MedWaste Admin' });
    expect(await getAdminInquiryNotes('inquiry-demo-1')).toEqual([note]);
    const inquiry = (await updateInquiryStatus('inquiry-demo-1', { status: 'handled' }));
    expect(inquiry).toMatchObject({ status: 'handled', handledByName: 'MedWaste Admin', handledAt: expect.any(String) });
    expect(Object.keys(inquiry)).not.toContain('notes');
    await login(customer);
    await expect(api('/admin/inquiries/inquiry-demo-1/notes')).rejects.toMatchObject({ status: 403 });
  });

  it('updates package visibility and values atomically across public plans, request days and overview data', async () => {
    await login(admin);
    const standard = (await getAdminPackages()).find(({ code }) => code === 'standard')!;
    const patch: AdminPackagePatchInput = { priceMonthlyPiasters: 310000, includedKgPerMonth: 120, pickupsPerWeek: 2, overagePricePerKgPiasters: 4000, pickupWeekdays: [6, 0], isPopular: true, isActive: false };
    const updated = await updateAdminPackage(standard.id, patch);
    expect(updated).toMatchObject({ priceMonthlyPiasters: 310000, includedKgPerMonth: 120, pickupWeekdays: [6, 0], isActive: false, isPopular: true });
    expect((await getAdminPackages()).filter(({ isPopular }) => isPopular)).toHaveLength(1);
    expect((await getPackages()).some(({ code }) => code === 'standard')).toBe(false);
    await login(customer);
    const subscription = await api<{ packageId: string; currentPackage?: { code: string; pickupWeekdays: number[]; priceMonthlyPiasters: number } | null }>('/me/subscription');
    expect(subscription).toMatchObject({ packageId: 'standard', currentPackage: { code: 'standard', pickupWeekdays: [6, 0], priceMonthlyPiasters: 310000 } });
    expect(subscription.currentPackage?.pickupWeekdays).toEqual([6, 0]);
  });

  it('applies the shared package helper with matching weekday and pickup counts', async () => {
    const original = mockDb.packages;
    const invalid = { pickupsPerWeek: 2, pickupWeekdays: [6] } as AdminPackagePatchInput;
    expect(() => applyAdminPackagePatch(original, 'standard', invalid)).toThrow();
  });

  it('round-trips operational settings, updates the admin account, and exposes only the customer renewal window', async () => {
    await login(admin);
    expect(await getAdminSettings()).toMatchObject({ lowStockThreshold: LOW_STOCK_THRESHOLD, renewalWindowDays: RENEWAL_WINDOW_DAYS });
    const updatedUser = await updateAdminAccount({ name: 'Operations Admin' });
    expect(updatedUser.name).toBe('Operations Admin');
    const settings = await updateAdminSettings({ lowStockThreshold: 0, renewalWindowDays: 14 });
    expect(settings).toMatchObject({ lowStockThreshold: 0, renewalWindowDays: 14 });
    const overview = await getAdminOverview();
    const products = await api<Array<{ id: string; stock: number; isActive: boolean }>>('/admin/products');
    expect(overview.settings).toEqual({ lowStockThreshold: 0, renewalWindowDays: 14 });
    expect(overview.counts.lowStock).toBe(products.filter((product) => isLowStock(product, 0)).length);
    expect(filterAdminProducts(mockDb.products, { q: '', category: '', stream: '', visibility: '', filter: 'low-stock', page: 1 }, settings.lowStockThreshold).map(({ id }) => id).sort()).toEqual(products.filter((product) => isLowStock(product, settings.lowStockThreshold)).map(({ id }) => id).sort());
    await login(customer);
    const customerSettings = await getCustomerSettings();
    expect(customerSettings).toEqual({ renewalWindowDays: 14 });
    expect(customerSettings).not.toHaveProperty('lowStockThreshold');
    await expect(api('/me/settings')).resolves.toEqual({ renewalWindowDays: 14 });
  });

  it('does not expose customer operations settings to administrators', async () => {
    await login(admin);
    await expect(api('/me/settings')).rejects.toMatchObject({ status: 403 });
  });
});
