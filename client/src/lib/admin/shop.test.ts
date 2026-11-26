import { describe, expect, it } from 'vitest';
import { adminShopParams, filterAdminOrders, filterAdminProducts, parseOrderFilters, parseProductFilters, productImageWarning, validateProductImage } from './shop';
import { mockDb } from '../../mocks/db';

describe('admin shop filters and uploads', () => {
  it('ignores invalid URL values and normalizes only supported filters', () => {
    const products = parseProductFilters(new URLSearchParams('category=nope&stream=nope&visibility=gone&filter=no&page=-4'));
    expect(products).toEqual({ q: '', category: '', stream: '', visibility: '', filter: '', page: 1 });
    expect(adminShopParams(products, null).toString()).toBe('');
    expect(parseOrderFilters(new URLSearchParams('status=nope&range=yesterday&page=1e3'))).toEqual({ q: '', status: 'placed', range: 'all', page: 1 });
  });
  it('combines product search, category, stream, visibility and low-stock', () => {
    const filters = parseProductFilters(new URLSearchParams('q=MW-DEMO&category=containers&stream=sharps&visibility=visible&filter=low-stock'));
    expect(filterAdminProducts(mockDb.products, filters).map(({ sku }) => sku)).toEqual(['MW-DEMO-SHARP-001']);
    expect(filterAdminProducts(mockDb.products, { ...filters, visibility: 'hidden' })).toEqual([]);
  });
  it('defaults to all time, uses Saturday-first Cairo dates and newest-first ordering', () => {
    const now = new Date('2026-11-25T23:15:00Z'); // Cairo Thursday 26th.
    const seed = mockDb.orders[0]!;
    const orders = ['2026-10-01', '2026-11-21', '2026-11-25', '2026-11-26', '2026-11-28'].map((date, index) => ({ ...seed, id: String(index), status: 'placed' as const, createdAt: `${date}T12:00:00Z` }));
    const filters = parseOrderFilters(new URLSearchParams());
    expect(filterAdminOrders(orders, mockDb.customers, filters, now)).toHaveLength(5);
    expect(filterAdminOrders(orders, mockDb.customers, { ...filters, range: 'today' }, now).map(({ id }) => id)).toEqual(['3']);
    expect(filterAdminOrders(orders, mockDb.customers, { ...filters, range: 'week' }, now).map(({ id }) => id)).toEqual(['3', '2', '1']);
    expect(filterAdminOrders(orders, mockDb.customers, { ...filters, range: '30days' }, now).map(({ id }) => id)).toEqual(['3', '2', '1']);
  });
  it('enforces hard image limits separately from non-blocking recommendations', () => {
    expect(validateProductImage({ type: 'image/svg+xml', size: 1 })).toBe('adminShopImageTypeError');
    expect(validateProductImage({ type: 'image/jpeg', size: 500 * 1024 + 1 })).toBe('adminShopImageSizeError');
    expect(validateProductImage({ type: 'image/webp', size: 500 * 1024 })).toBeNull();
    expect(productImageWarning(120 * 1024, 512, 384)).toBe(false);
    expect(productImageWarning(120 * 1024 + 1, 512, 384)).toBe(true);
    expect(productImageWarning(100, 512, 512)).toBe(true);
  });
});
