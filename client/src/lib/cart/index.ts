import { useSyncExternalStore } from 'react';

export interface CartItem { productId: string; qty: number }
const STORAGE_KEY = 'medwaste-cart';
const listeners = new Set<() => void>();

function readItems(): CartItem[] {
  try {
    const stored = globalThis.localStorage?.getItem(STORAGE_KEY);
    if (!stored) return [];
    const parsed: unknown = JSON.parse(stored);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is CartItem => (
      item !== null
      && typeof item === 'object'
      && typeof item.productId === 'string'
      && item.productId.length > 0
      && Number.isInteger(item.qty)
      && item.qty > 0
    )).map(({ productId, qty }) => ({ productId, qty }));
  } catch {
    return [];
  }
}

let items = readItems();

function persist(): void {
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // The in-memory cart remains usable when storage is unavailable.
  }
}

function notify(): void {
  for (const listener of listeners) listener();
}

function update(nextItems: CartItem[]): void {
  items = nextItems;
  persist();
  notify();
}

export const cartStore = {
  add(productId: string, qty = 1): void {
    if (!productId || !Number.isInteger(qty) || qty < 1) return;
    const existing = items.find((item) => item.productId === productId);
    update(existing
      ? items.map((item) => item.productId === productId ? { ...item, qty: item.qty + qty } : item)
      : [...items, { productId, qty }]);
  },
  remove(productId: string): void {
    update(items.filter((item) => item.productId !== productId));
  },
  clear(): void {
    update([]);
  },
  count(): number {
    return items.reduce((total, item) => total + item.qty, 0);
  },
  getSnapshot(): CartItem[] {
    return items;
  },
  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};

export function useCartCount(): number {
  return useSyncExternalStore(cartStore.subscribe, cartStore.count, () => 0);
}
