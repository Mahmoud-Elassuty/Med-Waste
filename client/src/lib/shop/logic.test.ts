import { describe, expect, it } from 'vitest';
import { products } from '../../content/products';
import {
  calculateCartSubtotal,
  cartSubtotalPiasters,
  filterProducts,
  formatShopMoney,
  getCartSuggestions,
  getRelatedProducts,
  normalizeShopSearchParams,
  parseShopFilters,
  shopSearchParams,
  toPiasters,
} from './logic';

describe('shop catalog helpers', () => {
  it('filters by category, stream, name, SKU, and description, including combined filters', () => {
    expect(filterProducts(products, { category: 'containers', stream: null, q: '' })
      .map(({ sku }) => sku)).toContain('MW-SHP-02');
    expect(filterProducts(products, { category: 'all', stream: 'infectious', q: '' })
      .map(({ sku }) => sku)).toContain('MW-YBG-50');
    expect(filterProducts(products, { category: 'all', stream: null, q: 'surface cleaner' })
      .map(({ sku }) => sku)).toEqual(['MW-CLN-05']);
    expect(filterProducts(products, { category: 'all', stream: null, q: 'mw-shp-02' })
      .map(({ sku }) => sku)).toEqual(['MW-SHP-02']);
    expect(filterProducts(products, { category: 'safety', stream: 'chemical', q: 'scoop' })
      .map(({ sku }) => sku)).toEqual(['MW-SPL-01']);
    expect(filterProducts(products, { category: 'labels', stream: 'pathological', q: 'not a label' })).toEqual([]);
  });

  it('parses only valid URL filter ids and preserves unrelated parameters when syncing', () => {
    expect(parseShopFilters('?category=unknown&stream=not-a-stream&q=Gloves')).toEqual({
      category: 'all',
      stream: null,
      q: 'Gloves',
    });
    expect(normalizeShopSearchParams('?category=unknown&stream=bad&q=%20&state=loading&ref=email', true).toString())
      .toBe('state=loading&ref=email');
    expect(normalizeShopSearchParams('?state=loading&category=all', false).toString()).toBe('');

    const params = shopSearchParams('?state=error&ref=email', {
      category: 'bags',
      stream: 'infectious',
      q: 'red bag',
    });
    expect(params.toString()).toBe('state=error&ref=email&category=bags&stream=infectious&q=red+bag');
    expect(shopSearchParams(params, { category: 'all', stream: null, q: '' }).toString()).toBe('state=error&ref=email');
  });

  it('keeps query whitespace during typing while filtering on trimmed text', () => {
    const params = shopSearchParams('', { category: 'all', stream: null, q: ' sharps ' });
    expect(params.get('q')).toBe(' sharps ');
    expect(filterProducts(products, parseShopFilters(params)).length).toBeGreaterThan(0);
  });

  it('returns up to three related products and never returns the selected product', () => {
    const sharps = products.find(({ sku }) => sku === 'MW-SHP-02')!;
    const related = getRelatedProducts(sharps, products);
    expect(related.length).toBeLessThanOrEqual(3);
    expect(related.some(({ sku }) => sku === sharps.sku)).toBe(false);
    expect(related.some(({ category }) => category === 'labels' || category === 'containers')).toBe(true);
  });

  it('suggests labels for bags and the specified waste containers, but not when labels are already in cart', () => {
    const labels = products.find(({ category }) => category === 'labels')!;
    const bag = products.find(({ sku }) => sku === 'MW-YBG-50')!;
    const sharps = products.find(({ sku }) => sku === 'MW-SHP-02')!;
    const pharma = products.find(({ sku }) => sku === 'MW-DEMO-PHARMA-001')!;
    const cleaner = products.find(({ sku }) => sku === 'MW-CLN-05')!;

    expect(getCartSuggestions([{ productId: bag.sku, qty: 1 }], products).map(({ sku }) => sku)).toEqual([labels.sku]);
    expect(getCartSuggestions([{ productId: sharps.sku, qty: 1 }], products).map(({ sku }) => sku)).toEqual([labels.sku]);
    expect(getCartSuggestions([{ productId: pharma.sku, qty: 1 }], products).map(({ sku }) => sku)).toEqual([labels.sku]);
    expect(getCartSuggestions([
      { productId: bag.sku, qty: 1 },
      { productId: labels.sku, qty: 1 },
    ], products)).toEqual([]);
    expect(getCartSuggestions([{ productId: cleaner.sku, qty: 1 }], products)).toEqual([]);
    expect(getCartSuggestions([{ productId: sharps.sku, qty: 1 }], products)).toHaveLength(1);
  });

  it('calculates money in integer piasters and formats amounts with EGP', () => {
    const decimalProduct = { ...products[0]!, sku: 'DECIMAL', price: 0.1 };
    const items = [{ productId: 'DECIMAL', qty: 3 }];
    expect(toPiasters(0.1 + 0.2)).toBe(30);
    expect(cartSubtotalPiasters(items, [decimalProduct])).toBe(30);
    expect(calculateCartSubtotal(items, [decimalProduct])).toBe(0.3);
    expect(formatShopMoney(1234.5)).toBe('1,234.50 EGP');
  });
});
