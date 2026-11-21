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

  it('keeps the in-memory cart usable when localStorage fails', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => { throw new Error('storage unavailable'); },
      setItem: () => { throw new Error('storage unavailable'); },
    });
    expect(() => cartStore.add('SKU-1', 2)).not.toThrow();
    expect(cartStore.count()).toBe(2);
  });
});
