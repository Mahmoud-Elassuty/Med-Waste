import { LOW_STOCK_THRESHOLD, type OrderStatus, type Role } from './constants/index.js';
import type { Order, Product } from './schemas/domain.js';
import { piastersToEgp } from './money.js';

type StockProduct = Pick<Product, 'isActive' | 'stock'>;
export function isLowStock(product: StockProduct, threshold = LOW_STOCK_THRESHOLD): boolean {
  return product.isActive && product.stock <= threshold;
}

// Same signature as isLowStock so callers can share configurable inventory settings.
export function isOutOfStock(product: StockProduct, _threshold = LOW_STOCK_THRESHOLD): boolean {
  void _threshold;
  return product.isActive && product.stock === 0;
}

export const ORDER_ACTIONS = ['confirm', 'deliver', 'cancel'] as const;
export type OrderAction = typeof ORDER_ACTIONS[number];
export interface OrderTransitionAction { type: OrderAction; timestamp: string; historyId: string; note?: string }
export interface OrderActor { id: string; role: Role; name: string }
export type OrderTransitionResult = { ok: true; order: Order } | { ok: false; error: { code: 'INVALID_TRANSITION'; message: string } };

/** Deterministic lifecycle: clock and history ID are supplied by the caller; never mutates the input. */
export function transitionOrder(order: Order, action: OrderTransitionAction, actor: OrderActor): OrderTransitionResult {
  const next: Record<OrderAction, OrderStatus> = { confirm: 'confirmed', deliver: 'delivered', cancel: 'cancelled' };
  const allowed = actor.role === 'admin' && (
    (action.type === 'confirm' && order.status === 'placed') ||
    (action.type === 'deliver' && order.status === 'confirmed') ||
    (action.type === 'cancel' && (order.status === 'placed' || order.status === 'confirmed'))
  );
  if (!allowed) return { ok: false, error: { code: 'INVALID_TRANSITION', message: 'This action is not available for the current order status.' } };
  return { ok: true, order: { ...order, status: next[action.type], updatedAt: action.timestamp, statusHistory: [...order.statusHistory, {
    id: action.historyId, orderId: order.id, from: order.status, to: next[action.type],
    actor: { id: actor.id, role: actor.role }, actorName: actor.name, timestamp: action.timestamp, note: action.note?.trim() || null,
  }] } };
}

/** Compact dashboard currency presentation, retaining cents only when present. */
export function formatCatalogMoney(piasters: number): string {
  return `${new Intl.NumberFormat('en-GB', { maximumFractionDigits: 2 }).format(piastersToEgp(piasters))} EGP`;
}
