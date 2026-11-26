import { beforeEach, describe, expect, it } from 'vitest';
import { isLowStock, type AdminProductInput } from '@medwaste/shared';
import { actOnAdminOrder, api, createAdminProduct, createOrder, deleteAdminProduct, getAdminOrder, getAdminOrders, getAdminOverview, getAdminProducts, getCustomerOrders, getProducts, login, setAuthToken, updateAdminOrder, updateAdminProduct } from '../lib/api';
import { DEMO_ADMIN_EMAIL, DEMO_ADMIN_PASSWORD, DEMO_CUSTOMER_PASSWORD, mockDb } from './db';
import { resetMockApi } from './handlers';

const admin = { email: DEMO_ADMIN_EMAIL, password: DEMO_ADMIN_PASSWORD };
const customer = { email: 'mariam@nileclinic.medwaste.test', password: DEMO_CUSTOMER_PASSWORD };
const input: AdminProductInput = { name: 'Facility Supply', sku: 'MW-NEW-01', slug: 'mw-new-01', category: 'safety', description: 'Supplies for facility handling.', pricePiasters: 15500, stock: 12, wasteTypes: ['general'], images: [], isActive: true, isFeatured: false };
beforeEach(() => { resetMockApi(); setAuthToken(null); });

describe('admin shop API', () => {
  it.each(['anonymous', 'customer'] as const)('protects all catalog/order endpoints from %s', async (role) => {
    if (role === 'customer') await login(customer);
    for (const [path, method, body] of [
      ['/admin/products', 'GET'], ['/admin/products', 'POST', input], ['/admin/products/MW-PPE-100', 'PATCH', { isActive: false }], ['/admin/products/MW-PPE-100', 'DELETE'],
      ['/admin/orders', 'GET'], ['/admin/orders/order-demo-3', 'GET'], ...['confirm', 'deliver', 'cancel'].map((action) => [`/admin/orders/order-demo-3/${action}`, 'POST', {}]),
    ] as const) await expect(api(path as string, { method: method as string, ...(body ? { body: JSON.stringify(body) } : {}) })).rejects.toMatchObject({ status: role === 'customer' ? 403 : 401 });
  });
  it('shares one catalog, CRUD, visibility, duplicate SKU and immutable SKU', async () => {
    await login(admin);
    const created = await createAdminProduct(input);
    expect((await getProducts()).some(({ sku }) => sku === created.sku)).toBe(true);
    await expect(createAdminProduct({ ...input, slug: 'another-slug' })).rejects.toMatchObject({ status: 409, details: { fieldErrors: { sku: expect.any(Array) } } });
    await expect(api(`/admin/products/${created.id}`, { method: 'PATCH', body: JSON.stringify({ sku: 'NEW-SKU' }) })).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
    await updateAdminProduct(created.id, { name: 'Updated supply', pricePiasters: 22000, isActive: false });
    expect((await getAdminProducts()).find(({ id }) => id === created.id)).toMatchObject({ name: 'Updated supply', pricePiasters: 22000, isActive: false });
    expect((await getProducts()).some(({ sku }) => sku === created.sku)).toBe(false);
    await updateAdminProduct(created.id, { isActive: true });
    expect((await getProducts()).find(({ sku }) => sku === created.sku)).toMatchObject({ name: 'Updated supply', price: 220 });
    expect(await deleteAdminProduct(created.id)).toEqual({ deleted: true });
    expect((await getAdminProducts()).some(({ id }) => id === created.id)).toBe(false);
    await expect(deleteAdminProduct(created.id)).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });
  it('keeps order snapshots after catalog editing and deletion, and skips deleted stock on cancellation', async () => {
    await login(admin);
    const before = await getAdminOrder('order-demo-3');
    const productId = before.items[0]!.productId;
    await updateAdminProduct(productId, { name: 'Updated catalog name', pricePiasters: 100 });
    expect((await getAdminOrder(before.id)).items).toEqual(before.items);
    await deleteAdminProduct(productId);
    const cancelled = await actOnAdminOrder(before.id, 'cancel', { note: 'As requested.' });
    expect(cancelled.items).toEqual(before.items);
    expect((await getAdminProducts()).some(({ id }) => id === productId)).toBe(false);
    await login(customer);
    const saved = (await getCustomerOrders()).find(({ id }) => id === before.id)!;
    expect(saved.items).toEqual(before.items);
    expect(saved.statusHistory.at(-1)).toMatchObject({ to: 'cancelled', note: 'As requested.', actorName: mockDb.users.find(({ role }) => role === 'admin')!.name });
  });
  it('places atomically, aggregates repeated product quantities and restores stock exactly once', async () => {
    const product = mockDb.products[0]!;
    const before = product.stock;
    await login(customer);
    await expect(createOrder({ items: [{ productId: product.id, quantity: 1 }, { productId: mockDb.products[1]!.id, quantity: 9999 }], shippingAddress: 'Example address', city: 'Cairo' })).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
    expect(mockDb.products[0]!.stock).toBe(before);
    const order = await createOrder({ items: [{ productId: product.id, quantity: 1 }, { productId: product.id, quantity: 2 }], shippingAddress: 'Example address', city: 'Cairo', notes: 'Reception' });
    expect(order.items).toHaveLength(1); expect(order.notes).toBe('Reception');
    expect(mockDb.products[0]!.stock).toBe(before - 3);
    await login(admin);
    await actOnAdminOrder(order.id, 'confirm', { note: 'Ready.' });
    await actOnAdminOrder(order.id, 'cancel', {});
    expect(mockDb.products[0]!.stock).toBe(before);
    await expect(actOnAdminOrder(order.id, 'cancel', {})).rejects.toMatchObject({ code: 'INVALID_TRANSITION' });
    expect(mockDb.products[0]!.stock).toBe(before);
  });
  it('confirms then delivers, retains compatibility PATCH, and rejects invalid transitions', async () => {
    await login(admin);
    await expect(actOnAdminOrder('order-demo-3', 'deliver', {})).rejects.toMatchObject({ code: 'INVALID_TRANSITION' });
    await updateAdminOrder('order-demo-3', { status: 'confirmed', note: 'Prepared.' });
    const delivered = await actOnAdminOrder('order-demo-3', 'deliver', { note: 'At reception.' });
    expect(delivered.status).toBe('delivered');
    expect(delivered.statusHistory.slice(-2).map(({ note }) => note)).toEqual(['Prepared.', 'At reception.']);
    await expect(actOnAdminOrder(delivered.id, 'cancel', {})).rejects.toMatchObject({ code: 'INVALID_TRANSITION' });
    await expect(actOnAdminOrder('unknown', 'confirm', {})).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });
  it('uses Cairo-relative real-catalog seeds and agrees with the Overview low-stock card', async () => {
    await login(admin);
    const products = await getAdminProducts();
    const overview = await getAdminOverview();
    expect(overview.counts.lowStock).toBe(products.filter((product) => isLowStock(product)).length);
    expect(products.filter(({ isActive }) => !isActive)).toHaveLength(1);
    expect(products.filter(({ isActive, stock }) => isActive && stock === 0)).toHaveLength(1);
    const orders = await getAdminOrders();
    expect(orders).toHaveLength(17);
    expect(['placed', 'confirmed', 'delivered', 'cancelled'].map((status) => orders.filter((order) => order.status === status).length)).toEqual([6, 3, 6, 2]);
    expect(orders.every(({ items }) => items.every((item) => products.some((product) => product.sku === item.sku && product.name === item.name)))).toBe(true);
    const visible = await getProducts();
    expect(visible.every(({ sku }) => products.find((product) => product.sku === sku)?.isActive)).toBe(true);
  });
  it('accepts in-memory upload URLs and rejects oversized/invalid images at the API boundary', async () => {
    await login(admin);
    const created = await createAdminProduct({ ...input, images: ['data:image/png;base64,aGVsbG8='] });
    expect(created.images[0]).toBe('data:image/png;base64,aGVsbG8=');
    await expect(api(`/admin/products/${created.id}`, { method: 'PATCH', body: JSON.stringify({ images: ['data:image/png;base64,' + 'AAAA'.repeat(180000)] }) })).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
  });
});
