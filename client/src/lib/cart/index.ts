import { useEffect, useRef, useSyncExternalStore } from 'react';

export interface CartItem { productId: string; qty: number }
const STORAGE_KEY = 'medwaste-cart';
let ownerId: string | null = null;
const storageKey = () => ownerId ? `${STORAGE_KEY}:user:${ownerId}` : STORAGE_KEY;
export const OPEN_CART_EVENT = 'medwaste:open-cart';
const listeners = new Set<() => void>();

/** Opens the shared cart drawer from any public product surface. */
export function openCartDrawer(): void {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(OPEN_CART_EVENT));
}

function readItems(): CartItem[] {
  try {
    const stored = globalThis.localStorage?.getItem(storageKey());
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
    globalThis.localStorage?.setItem(storageKey(), JSON.stringify(items));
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
  setOwner(nextOwnerId: string | null): void {
    if (ownerId === nextOwnerId) return;
    ownerId = nextOwnerId;
    items = readItems();
    notify();
  },
  add(productId: string, qty = 1): void {
    if (!productId || !Number.isInteger(qty) || qty < 1) return;
    const existing = items.find((item) => item.productId === productId);
    update(existing
      ? items.map((item) => item.productId === productId ? { ...item, qty: item.qty + qty } : item)
      : [...items, { productId, qty }]);
  },
  setQty(productId: string, qty: number): void {
    if (!productId || !Number.isInteger(qty)) return;
    if (qty <= 0) {
      update(items.filter((item) => item.productId !== productId));
      return;
    }
    if (!items.some((item) => item.productId === productId)) return;
    update(items.map((item) => item.productId === productId ? { ...item, qty } : item));
  },
  remove(productId: string): void {
    update(items.filter((item) => item.productId !== productId));
  },
  clear(): void {
    update([]);
  },
  clearForOwner(nextOwnerId: string | null): void {
    if (ownerId === nextOwnerId) {
      update([]);
      return;
    }
    try {
      globalThis.localStorage?.setItem(nextOwnerId ? `${STORAGE_KEY}:user:${nextOwnerId}` : STORAGE_KEY, '[]');
    } catch {
      // Keep the active cart usable when storage is unavailable.
    }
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

/** Cart API shared by the Shop page and the existing public Navbar badge. */
export function useCart() {
  const items = useSyncExternalStore(cartStore.subscribe, cartStore.getSnapshot, () => []);
  return {
    items,
    count: items.reduce((total, item) => total + item.qty, 0),
    add: cartStore.add,
    setQty: cartStore.setQty,
    remove: cartStore.remove,
    clear: cartStore.clear,
  };
}

export function useCartCount(): number {
  const count = useSyncExternalStore(cartStore.subscribe, cartStore.count, () => 0);
  const previousCount = useRef(count);

  useEffect(() => {
    const changed = previousCount.current !== count;
    previousCount.current = count;
    if (!changed || count === 0 || typeof window.matchMedia !== 'function') return;
    if (!window.matchMedia('(prefers-reduced-motion: no-preference)').matches) return;

    const badge = document.querySelector<HTMLElement>('a[href="/app/cart"] span');
    if (typeof badge?.animate !== 'function') return;
    badge.animate(
      [{ transform: 'scale(1)' }, { transform: 'scale(1.2)' }, { transform: 'scale(1)' }],
      { duration: 220, easing: 'ease-out' },
    );
  }, [count]);

  return count;
}
