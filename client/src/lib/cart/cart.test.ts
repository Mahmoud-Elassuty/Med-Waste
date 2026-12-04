import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cartStore } from './index';

describe('cart store', () => {
  beforeEach(() => cartStore.clear());
  afterEach(() => {
    vi.unstubAllGlobals();
    cartStore.clear();
  });

  it('adds quantities, removes items, and counts units', () => {
    cartStore.add('SKU-1');
    cartStore.add('SKU-1', 2);
    cartStore.add('SKU-2');
    expect(cartStore.getSnapshot()).toEqual([{ productId: 'SKU-1', qty: 3 }, { productId: 'SKU-2', qty: 1 }]);
    expect(cartStore.count()).toBe(4);
    cartStore.remove('SKU-1');
    expect(cartStore.getSnapshot()).toEqual([{ productId: 'SKU-2', qty: 1 }]);
    expect(cartStore.count()).toBe(1);
  });

  it('sets stepper quantities and removes an item when its quantity reaches zero', () => {
    cartStore.add('SKU-1', 3);
    cartStore.setQty('SKU-1', 2);
    expect(cartStore.getSnapshot()).toEqual([{ productId: 'SKU-1', qty: 2 }]);
    cartStore.setQty('SKU-1', 0);
    expect(cartStore.getSnapshot()).toEqual([]);
    expect(cartStore.count()).toBe(0);
  });

  it('persists valid cart quantities in localStorage', () => {
    cartStore.add('SKU-1', 2);
    cartStore.setQty('SKU-1', 4);
    expect(localStorage.getItem('medwaste-cart')).toBe('[{"productId":"SKU-1","qty":4}]');
  });

  it('clears the paid account cart even before that account is restored', () => {
    cartStore.setOwner('customer-1');
    cartStore.add('PAID-SKU');
    cartStore.setOwner(null);
    cartStore.add('GUEST-SKU');
    cartStore.clearForOwner('customer-1');
    expect(cartStore.getSnapshot()).toEqual([{ productId: 'GUEST-SKU', qty: 1 }]);
    cartStore.setOwner('customer-1');
    expect(cartStore.getSnapshot()).toEqual([]);
    cartStore.setOwner(null);
  });

  it('keeps the in-memory cart usable when localStorage fails', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => { throw new Error('storage unavailable'); },
      setItem: () => { throw new Error('storage unavailable'); },
    });
    expect(() => cartStore.add('SKU-1', 2)).not.toThrow();
    expect(cartStore.count()).toBe(2);
  });
});
