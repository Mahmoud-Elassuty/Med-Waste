import type { ProductPublicDTO, WasteType } from '@medwaste/shared';
import type { CartItem } from '../cart';

export const SHOP_CATEGORIES = ['all', 'containers', 'bags', 'labels', 'safety'] as const;
export type ShopCategory = (typeof SHOP_CATEGORIES)[number];

const wasteStreams: WasteType[] = ['infectious', 'sharps', 'pathological', 'pharmaceutical', 'chemical', 'general'];
const validShopStates = ['loading', 'empty', 'error'];

export interface ShopFilters {
  category: ShopCategory;
  stream: WasteType | null;
  q: string;
}

function asSearchParams(search: string | URLSearchParams): URLSearchParams {
  return search instanceof URLSearchParams ? new URLSearchParams(search) : new URLSearchParams(search);
}

function isShopCategory(value: string | null): value is ShopCategory {
  return Boolean(value && SHOP_CATEGORIES.includes(value as ShopCategory));
}

function isWasteStream(value: string | null): value is WasteType {
  return Boolean(value && wasteStreams.includes(value as WasteType));
}

/** Parses known, valid filter ids; unknown query values leave the filter unset. */
export function parseShopFilters(search: string | URLSearchParams): ShopFilters {
  const params = asSearchParams(search);
  const category = params.get('category');
  const stream = params.get('stream');
  return {
    category: isShopCategory(category) ? category : 'all',
    stream: isWasteStream(stream) ? stream : null,
    q: params.get('q') ?? '',
  };
}

/** Keeps the current route's other parameters while synchronizing valid shop filters. */
export function shopSearchParams(search: string | URLSearchParams, filters: ShopFilters): URLSearchParams {
  const params = asSearchParams(search);
  params.delete('category');
  params.delete('stream');
  params.delete('q');
  if (filters.category !== 'all') params.set('category', filters.category);
  if (filters.stream) params.set('stream', filters.stream);
  if (filters.q.trim()) params.set('q', filters.q);
  return params;
}

/** Canonicalizes invalid or empty filter params without dropping unrelated params. */
export function normalizeShopSearchParams(search: string | URLSearchParams, devMode: boolean): URLSearchParams {
  const params = asSearchParams(search);
  const filters = parseShopFilters(params);
  if (filters.category === 'all') params.delete('category');
  if (!filters.stream) params.delete('stream');
  if (filters.q.trim()) params.set('q', filters.q);
  else params.delete('q');
  if (devMode && !validShopStates.includes(params.get('state') ?? '')) params.delete('state');
  if (!devMode) params.delete('state');
  return params;
}

function matchesCategory(product: ProductPublicDTO, category: ShopCategory): boolean {
  if (category === 'all') return true;
  if (category === 'safety') return !['containers', 'bags', 'labels'].includes(product.category);
  return product.category === category;
}

/** Category, stream and free-text filters can be combined. */
export function filterProducts(products: readonly ProductPublicDTO[], filters: ShopFilters): ProductPublicDTO[] {
  const query = filters.q.trim().toLocaleLowerCase('en-US');
  return products.filter((product) => {
    if (!matchesCategory(product, filters.category)) return false;
    if (filters.stream && !product.wasteTypes.includes(filters.stream)) return false;
    if (!query) return true;
    const searchable = `${product.name} ${product.sku} ${product.description ?? ''}`.toLocaleLowerCase('en-US');
    return searchable.includes(query);
  });
}

/** Related products rank shared waste streams first, then the same catalog category. */
export function getRelatedProducts(product: ProductPublicDTO, products: readonly ProductPublicDTO[]): ProductPublicDTO[] {
  return products
    .filter((candidate) => candidate.sku !== product.sku)
    .map((candidate, index) => ({
      candidate,
      index,
      sharedStreams: candidate.wasteTypes.filter((stream) => product.wasteTypes.includes(stream)).length,
      sameCategory: candidate.category === product.category,
    }))
    .sort((first, second) => second.sharedStreams - first.sharedStreams
      || Number(second.sameCategory) - Number(first.sameCategory)
      || first.index - second.index)
    .slice(0, 3)
    .map(({ candidate }) => candidate);
}

/** Labels are suggested when a cart contains bags or a segregated waste container. */
export function getCartSuggestions(items: readonly CartItem[], products: readonly ProductPublicDTO[]): ProductPublicDTO[] {
  const cartProducts = items
    .map((item) => products.find((product) => product.sku === item.productId))
    .filter((product): product is ProductPublicDTO => Boolean(product));
  if (cartProducts.some((product) => product.category === 'labels')) return [];

  const needsLabels = cartProducts.some((product) => product.category === 'bags'
    || (product.category === 'containers'
      && product.wasteTypes.some((stream) => ['sharps', 'pathological', 'pharmaceutical', 'chemical'].includes(stream))));
  if (!needsLabels) return [];

  return products.filter((product) => product.category === 'labels').slice(0, 2);
}

/** Converts EGP to integer piasters before multiplying or summing. */
export function toPiasters(amount: number): number {
  if (!Number.isFinite(amount) || amount < 0) return 0;
  return Math.round(amount * 100);
}

export function cartSubtotalPiasters(items: readonly CartItem[], products: readonly ProductPublicDTO[]): number {
  const prices = new Map(products.map((product) => [product.sku, toPiasters(product.price)]));
  return items.reduce((subtotal, item) => subtotal + (prices.get(item.productId) ?? 0) * item.qty, 0);
}

export function calculateCartSubtotal(items: readonly CartItem[], products: readonly ProductPublicDTO[]): number {
  return cartSubtotalPiasters(items, products) / 100;
}

const shopMoneyFormatter = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function formatShopMoney(amount: number): string {
  return `${shopMoneyFormatter.format(Math.max(0, Number.isFinite(amount) ? amount : 0))} EGP`;
}
