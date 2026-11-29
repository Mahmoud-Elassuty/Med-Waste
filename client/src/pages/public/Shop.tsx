import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faBoxOpen, faRotateRight } from '@fortawesome/free-solid-svg-icons';
import type { ProductPublicDTO, WasteType } from '@medwaste/shared';
import { Container } from '../../components/ui/Container';
import { EmptyState } from '../../components/ui/EmptyState';
import { Skeleton } from '../../components/ui/Skeleton';
import { Button } from '../../components/ui/Button';
import { CartDrawer } from '../../components/shop/CartDrawer';
import { ShopBanner } from '../../components/shop/ShopBanner';
import { ShopFilters } from '../../components/shop/ShopFilters';
import { ShopProductCard } from '../../components/shop/ShopProductCard';
import { useProducts } from '../../hooks';
import { useCart } from '../../lib/cart';
import { t } from '../../lib/i18n';
import {
  filterProducts,
  normalizeShopSearchParams,
  parseShopFilters,
  shopSearchParams,
  type ShopCategory,
} from '../../lib/shop/logic';

const emptyProducts: ProductPublicDTO[] = [];

export function ShopPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { data, isLoading, isError, refetch } = useProducts();
  const products = data ?? emptyProducts;
  const cart = useCart();
  const [cartOpen, setCartOpen] = useState(false);
  const [announcement, setAnnouncement] = useState('');
  const filters = parseShopFilters(searchParams);
  const devState = import.meta.env.VITE_USE_MOCK === 'true' ? searchParams.get('state') : null;
  const forcedLoading = devState === 'loading';
  const forcedEmpty = devState === 'empty';
  const forcedError = devState === 'error';

  useEffect(() => {
    const normalized = normalizeShopSearchParams(searchParams, import.meta.env.VITE_USE_MOCK === 'true');
    if (normalized.toString() !== searchParams.toString()) setSearchParams(normalized, { replace: true });
  }, [searchParams, setSearchParams]);

  const navbarHeight = useNavbarHeight();
  const filteredProducts = useMemo(() => filterProducts(products, filters), [
    products, filters.category, filters.stream, filters.q,
  ]);
  const categoryCounts = useMemo(() => ({
    all: filterProducts(products, { ...filters, category: 'all' }).length,
    containers: filterProducts(products, { ...filters, category: 'containers' }).length,
    bags: filterProducts(products, { ...filters, category: 'bags' }).length,
    labels: filterProducts(products, { ...filters, category: 'labels' }).length,
    safety: filterProducts(products, { ...filters, category: 'safety' }).length,
  }), [products, filters.stream, filters.q]);

  const updateFilters = (next: Partial<{ category: ShopCategory; stream: WasteType | null; q: string }>) => {
    const params = shopSearchParams(searchParams, { ...filters, ...next });
    setSearchParams(params, { replace: true });
  };

  const clearFilters = () => updateFilters({ category: 'all', stream: null, q: '' });

  const announce = (message: string, product?: ProductPublicDTO) => {
    setAnnouncement(product ? `${message} ${product.name}.` : message);
  };

  const addProduct = (product: ProductPublicDTO) => {
    cart.add(product.sku);
    setCartOpen(true);
    announce(t('shopCartChangedAdded'), product);
  };

  const setProductQuantity = (product: ProductPublicDTO, quantity: number) => {
    const previousQuantity = cart.items.find((item) => item.productId === product.sku)?.qty ?? 0;
    cart.setQty(product.sku, quantity);
    if (quantity <= 0) announce(t('shopCartChangedRemoved'), product);
    else if (quantity > previousQuantity) announce(t('shopCartChangedAdded'), product);
    else announce(t('shopCartChangedUpdated'), product);
  };

  const removeProduct = (product: ProductPublicDTO) => {
    cart.remove(product.sku);
    announce(t('shopCartChangedRemoved'), product);
  };

  const retry = () => {
    if (forcedError) {
      const params = new URLSearchParams(searchParams);
      params.delete('state');
      setSearchParams(params, { replace: true });
    } else {
      void refetch();
    }
  };

  const showLoading = forcedLoading || (!forcedEmpty && !forcedError && isLoading);
  const showError = !forcedLoading && (forcedError || (!forcedEmpty && isError));
  const showEmptyCatalog = !showLoading && !showError && (forcedEmpty || products.length === 0);
  const showNoMatches = !showLoading && !showError && !showEmptyCatalog && filteredProducts.length === 0;
  return <>
    <ShopBanner productCount={products.length} cartCount={cart.count} onOpenCart={() => setCartOpen(true)} />
    <div className="sticky z-30" style={{ top: navbarHeight }} data-testid="shop-sticky-filters">
      <ShopFilters
        filters={filters}
        categoryCounts={categoryCounts}
        onCategoryChange={(category) => updateFilters({ category })}
        onStreamChange={(stream) => updateFilters({ stream })}
        onQueryChange={(q) => updateFilters({ q })}
      />
    </div>

    <section aria-label={t('shopBannerEyebrow')} className="bg-white-50 py-8 sm:py-10 lg:py-12">
      <Container>
        <p className="sr-only" aria-live="polite" aria-atomic="true">{announcement}</p>
        {showLoading && <ProductSkeletons />}
        {showError && <div role="alert" className="grid justify-items-center gap-4 rounded-2xl border border-mist-100 bg-white px-6 py-12 text-center">
          <FontAwesomeIcon icon={faBoxOpen} aria-hidden="true" className="text-2xl text-teal-700" />
          <p className="max-w-md text-sm leading-6 text-slate-500">{t('shopError')}</p>
          <Button type="button" variant="outline" leadingIcon={faRotateRight} onClick={retry}>{t('homeRetry')}</Button>
        </div>}
        {showEmptyCatalog && <EmptyState icon={faBoxOpen} title={t('shopEmptyTitle')} description={t('shopEmptyDescription')} />}
        {showNoMatches && <EmptyState
          icon={faBoxOpen}
          title={t('shopNoMatchesTitle')}
          description={t('shopNoMatchesDescription')}
          action={<Button type="button" variant="outline" onClick={clearFilters}>{t('shopClearFilters')}</Button>}
        />}
        {!showLoading && !showError && !showEmptyCatalog && !showNoMatches && <div className="grid grid-cols-1 items-stretch gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
          {filteredProducts.map((product) => <ShopProductCard
            key={product.sku}
            product={product}
            quantity={cart.items.find((item) => item.productId === product.sku)?.qty ?? 0}
            onAdd={() => addProduct(product)}
            onSetQuantity={(quantity) => setProductQuantity(product, quantity)}
          />)}
        </div>}
      </Container>
    </section>

    <CartDrawer
      open={cartOpen}
      onOpenChange={setCartOpen}
      items={cart.items}
      products={products}
      onAdd={addProduct}
      onSetQuantity={setProductQuantity}
      onRemove={removeProduct}
      onClear={cart.clear}
    />
  </>;
}

function useNavbarHeight(): number {
  const [height, setHeight] = useState(() => {
    if (typeof document === 'undefined') return 0;
    return document.querySelector('header[data-nav-state]')?.getBoundingClientRect().height ?? 0;
  });

  useEffect(() => {
    const header = document.querySelector('header[data-nav-state]');
    if (!header) return;
    const update = () => setHeight(header.getBoundingClientRect().height);
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update);
    observer?.observe(header);
    window.addEventListener('resize', update, { passive: true });
    const frame = typeof window.requestAnimationFrame === 'function' ? window.requestAnimationFrame(update) : undefined;
    if (frame === undefined) update();
    return () => {
      if (frame !== undefined) window.cancelAnimationFrame(frame);
      observer?.disconnect();
      window.removeEventListener('resize', update);
    };
  }, []);

  return height;
}

function ProductSkeletons() {
  return <div role="status" aria-label={t('shopLoading')} aria-busy="true" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
    {Array.from({ length: 6 }, (_, index) => <div key={index} className="overflow-hidden rounded-2xl border border-mist-100 bg-white p-4 shadow-sm">
      <Skeleton className="aspect-[4/3] w-full rounded-xl" />
      <Skeleton shape="text" className="mt-4 w-1/3" />
      <Skeleton shape="text" className="mt-3 h-6 w-4/5" />
      <Skeleton shape="text" className="mt-3 w-full" />
      <Skeleton shape="text" className="mt-2 w-3/4" />
      <div className="mt-5 flex items-center justify-between"><Skeleton shape="text" className="w-1/4" /><Skeleton className="h-11 w-28 rounded-full" /></div>
    </div>)}
  </div>;
}
