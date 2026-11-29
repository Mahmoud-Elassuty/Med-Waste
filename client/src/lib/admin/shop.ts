import { isLowStock, LOW_STOCK_THRESHOLD, ORDER_STATUSES, WASTE_TYPES, WEEK_START, todayInCairo, type Customer, type Order, type OrderStatus, type Product, type ProductCategory, type WasteType } from '@medwaste/shared';
import type { TranslationKey } from '../i18n';

export const adminCategories = ['containers', 'bags', 'labels', 'safety'] as const;
export const categoryLabels: Record<ProductCategory, TranslationKey> = { containers: 'adminShopContainers', bags: 'adminShopBags', labels: 'adminShopLabels', safety: 'adminShopSafety', cleaning: 'adminShopSafety', tools: 'adminShopSafety' };
export const streamLabels: Record<WasteType, TranslationKey> = { infectious: 'wasteInfectious', sharps: 'wasteSharps', pathological: 'wastePathological', pharmaceutical: 'wastePharmaceutical', chemical: 'wasteChemical', general: 'wasteGeneral' };
export const orderRanges = ['all', 'today', 'week', '30days'] as const;
export type OrderRange = typeof orderRanges[number];
export interface ProductFilters { q: string; category: string; stream: string; visibility: string; filter: string; page: number }
export interface OrderFilters { q: string; status: OrderStatus | 'all'; range: OrderRange; page: number }
const pageValue = (value: string | null) => value && /^[1-9]\d*$/.test(value) && Number.isSafeInteger(Number(value)) ? Number(value) : 1;
const valid = (value: string | null, options: readonly string[], fallback = '') => value && options.includes(value) ? value : fallback;
export function parseProductFilters(params: URLSearchParams): ProductFilters {
  return { q: params.get('q') ?? '', category: valid(params.get('category'), adminCategories), stream: valid(params.get('stream'), WASTE_TYPES), visibility: valid(params.get('visibility'), ['visible', 'hidden']), filter: valid(params.get('filter'), ['low-stock']), page: pageValue(params.get('page')) };
}
export function parseOrderFilters(params: URLSearchParams): OrderFilters {
  return { q: params.get('q') ?? '', status: valid(params.get('status'), [...ORDER_STATUSES, 'all'], 'placed') as OrderFilters['status'], range: valid(params.get('range'), orderRanges, 'all') as OrderRange, page: pageValue(params.get('page')) };
}
/** Only known filters survive normalization; preserve DEV state forcing. */
export function adminShopParams(filters: ProductFilters | OrderFilters, state: string | null): URLSearchParams {
  const result = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (key === 'page' && value === 1 || key === 'status' && value === 'placed' || key === 'range' && value === 'all' || value === '') continue;
    result.set(key, String(value));
  }
  if (import.meta.env.VITE_USE_MOCK === 'true' && state && ['loading', 'empty', 'error', 'no-results'].includes(state)) result.set('state', state);
  return result;
}
export function filterAdminProducts(products: readonly Product[], filters: ProductFilters, lowStockThreshold = LOW_STOCK_THRESHOLD): Product[] {
  const q = filters.q.trim().toLocaleLowerCase('en');
  return products.filter((product) => (!q || `${product.name} ${product.sku}`.toLocaleLowerCase('en').includes(q))
    && (!filters.category || (filters.category === 'safety' ? ['safety', 'cleaning', 'tools'].includes(product.category) : product.category === filters.category))
    && (!filters.stream || product.wasteTypes.includes(filters.stream as WasteType))
    && (!filters.visibility || product.isActive === (filters.visibility === 'visible'))
    && (!filters.filter || isLowStock(product, lowStockThreshold)));
}
export function filterAdminOrders(orders: readonly Order[], customers: readonly Customer[], filters: OrderFilters, now = new Date()): Order[] {
  const facilities = new Map(customers.map((customer) => [customer.id, customer.facilityName]));
  const q = filters.q.trim().toLocaleLowerCase('en');
  const today = todayInCairo(now);
  const start = new Date(`${today}T00:00:00Z`);
  const end = new Date(start);
  if (filters.range === 'week') { start.setUTCDate(start.getUTCDate() - (start.getUTCDay() - WEEK_START + 7) % 7); end.setTime(start.getTime() + 6 * 86400000); }
  if (filters.range === '30days') start.setUTCDate(start.getUTCDate() - 29);
  return orders.filter((order) => (filters.status === 'all' || order.status === filters.status)
    && (!q || `${order.number} ${order.customerId ? facilities.get(order.customerId) ?? '' : ''} ${order.guestContact?.facility ?? ''} ${order.guestContact?.name ?? ''} ${order.guestContact?.email ?? ''}`.toLocaleLowerCase('en').includes(q))
    && (filters.range === 'all' || (todayInCairo(new Date(order.createdAt)) >= start.toISOString().slice(0, 10) && todayInCairo(new Date(order.createdAt)) <= end.toISOString().slice(0, 10))))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.number.localeCompare(a.number));
}

export function validateProductImage(file: Pick<File, 'type' | 'size'>): TranslationKey | null {
  if (!['image/webp', 'image/png', 'image/jpeg'].includes(file.type)) return 'adminShopImageTypeError';
  return file.size > 500 * 1024 ? 'adminShopImageSizeError' : null;
}
export function productImageWarning(size: number, width: number, height: number): boolean {
  return size > 120 * 1024 || (height > 0 && Math.abs(width / height - 4 / 3) > 0.2);
}
