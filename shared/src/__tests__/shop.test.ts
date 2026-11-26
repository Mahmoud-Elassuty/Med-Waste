import { describe, expect, it } from 'vitest';
import { adminProductInputSchema, adminProductPatchInputSchema, orderSchema, type Order } from '../schemas/domain.js';
import { isLowStock, isOutOfStock, ORDER_ACTIONS, transitionOrder, formatCatalogMoney } from '../shop.js';
import { ORDER_STATUSES } from '../constants/index.js';

const at = '2026-11-25T09:00:00Z';
const order: Order = { id: 'order-1', number: 'ORD-2026-0001', code: 'OR-2026-000001', customerId: 'customer-1', items: [{ id: 'item-1', productId: 'product-1', name: 'Waste Stream Labels', sku: 'MW-LBL-01', unitPricePiasters: 12500, quantity: 2 }], totalPiasters: 25000, status: 'placed', shippingAddress: null, city: null, statusHistory: [], createdAt: at, updatedAt: at };
const product = { name: 'Waste Stream Labels', sku: 'MW-LBL-01', slug: 'labels', category: 'labels', wasteTypes: ['general'], pricePiasters: 12500, stock: 10, images: ['/products/labels.webp'], isActive: true, isFeatured: false };

describe('shared stock rules', () => {
  it.each([0, 1, 9, 10, 11])('handles threshold edge %i and hidden stock', (stock) => {
    expect(isLowStock({ stock, isActive: true })).toBe(stock <= 10);
    expect(isOutOfStock({ stock, isActive: true })).toBe(stock === 0);
    expect(isLowStock({ stock, isActive: false })).toBe(false);
    expect(isOutOfStock({ stock, isActive: false })).toBe(false);
    expect(isLowStock({ stock, isActive: true }, 0)).toBe(stock === 0);
  });
  it('accepts a configurable threshold and compact money display', () => {
    expect(isLowStock({ stock: 14, isActive: true }, 15)).toBe(true);
    expect(isOutOfStock({ stock: 0, isActive: true }, 15)).toBe(true);
    expect(formatCatalogMoney(115000)).toBe('1,150 EGP');
    expect(formatCatalogMoney(115025)).toBe('1,150.25 EGP');
  });
});

describe('pure order lifecycle and snapshots', () => {
  for (const status of ORDER_STATUSES) for (const type of ORDER_ACTIONS) for (const role of ['customer', 'admin'] as const) {
    it(`${role}: ${status} → ${type}`, () => {
      const input = structuredClone({ ...order, status });
      const snapshot = structuredClone(input);
      const actor = { id: 'actor', role, name: 'Admin Example' };
      const action = { type, timestamp: '2026-11-26T10:30:00Z', historyId: 'event-1', note: 'Prepared for reception.' };
      const result = transitionOrder(input, action, actor);
      const allowed = role === 'admin' && (status === 'placed' && type === 'confirm' || status === 'confirmed' && type === 'deliver' || ['placed', 'confirmed'].includes(status) && type === 'cancel');
      expect(result.ok).toBe(allowed);
      expect(input).toEqual(snapshot);
      expect(result).toEqual(transitionOrder(input, action, actor));
      if (result.ok) {
        expect(orderSchema.safeParse(result.order).success).toBe(true);
        expect(result.order.items).toEqual(order.items);
        expect(result.order.totalPiasters).toBe(25000);
        expect(result.order.statusHistory.at(-1)).toMatchObject({ actorName: actor.name, note: action.note, from: status, actor: { id: 'actor', role } });
      } else expect(result.error.code).toBe('INVALID_TRANSITION');
    });
  }
});

describe('product write contracts', () => {
  it.each(['ab', 'lower-case', 'ABC DEF', 'A'.repeat(25), 'A_B'])('rejects SKU %s', (sku) => { expect(adminProductInputSchema.safeParse({ ...product, sku }).success).toBe(false); });
  it.each([{ pricePiasters: 0 }, { pricePiasters: 1.1 }, { stock: -1 }, { stock: 1.5 }, { stock: 100001 }, { wasteTypes: [] }, { description: 'x'.repeat(201) }, { images: ['https://example.com/image.jpg'] }, { images: ['data:image/svg+xml;base64,AAAA'] }])('rejects invalid product %o', (change) => {
    expect(adminProductInputSchema.safeParse({ ...product, ...change }).success).toBe(false);
  });
  it('allows image-less products, price cents, exact bounds and create-only SKU', () => {
    expect(adminProductInputSchema.safeParse({ ...product, images: [], pricePiasters: 1, stock: 100000, sku: 'ABC' }).success).toBe(true);
    expect(adminProductPatchInputSchema.safeParse({ sku: 'ABC' }).success).toBe(false);
    expect(adminProductPatchInputSchema.safeParse({ isActive: false }).success).toBe(true);
    expect(adminProductPatchInputSchema.safeParse({}).success).toBe(false);
  });
  it('bounds delivery notes', () => {
    expect(orderSchema.safeParse({ ...order, notes: 'x'.repeat(300) }).success).toBe(true);
    expect(orderSchema.safeParse({ ...order, notes: 'x'.repeat(301) }).success).toBe(false);
  });
});
