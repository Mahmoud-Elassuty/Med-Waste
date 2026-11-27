import { useMemo, useState } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faArrowRight, faCartPlus, faChevronRight, faMinus, faPlus, faRotateRight, faTruckFast } from '@fortawesome/free-solid-svg-icons';
import type { ProductPublicDTO, WasteType } from '@medwaste/shared';
import { Link, useParams } from 'react-router-dom';
import { ProductImage } from '../../components/shop/ShopProductCard';
import { Button } from '../../components/ui/Button';
import { Container } from '../../components/ui/Container';
import { EmptyState } from '../../components/ui/EmptyState';
import { Skeleton } from '../../components/ui/Skeleton';
import { useProducts } from '../../hooks';
import { openCartDrawer, useCart } from '../../lib/cart';
import { t } from '../../lib/i18n';
import { formatShopMoney, getRelatedProducts } from '../../lib/shop/logic';

const streamMeta: Record<WasteType, { label: Parameters<typeof t>[0]; dot: string }> = {
  infectious: { label: 'wasteInfectious', dot: 'bg-waste-infectious' },
  sharps: { label: 'wasteSharps', dot: 'bg-waste-sharps' },
  pathological: { label: 'wastePathological', dot: 'bg-waste-pathological' },
  pharmaceutical: { label: 'wastePharmaceutical', dot: 'bg-waste-pharmaceutical' },
  chemical: { label: 'wasteChemical', dot: 'bg-waste-chemical' },
  general: { label: 'wasteGeneral', dot: 'bg-waste-general' },
};

const categoryKeys: Record<ProductPublicDTO['category'], Parameters<typeof t>[0]> = {
  containers: 'shopCategoryContainers',
  bags: 'shopCategoryBags',
  labels: 'shopCategoryLabels',
  safety: 'shopCategorySafety',
  cleaning: 'shopCategoryCleaning',
  tools: 'shopCategoryTools',
};

export function ProductDetailPage() {
  const { slug = '' } = useParams();
  const { data, isLoading, isError, refetch } = useProducts();
  const products = data ?? [];
  const product = products.find((item) => item.slug === slug);
  const cart = useCart();
  const [quantityToAdd, setQuantityToAdd] = useState(1);
  const [announcement, setAnnouncement] = useState('');
  const related = useMemo(() => product ? getRelatedProducts(product, products) : [], [product, products]);

  if (isLoading) return <DetailLoading />;
  if (isError) return <section className="bg-white-50 py-16 sm:py-20"><Container><div role="alert" className="mx-auto grid max-w-xl justify-items-center gap-4 rounded-2xl border border-mist-100 bg-white px-6 py-12 text-center"><p className="text-sm leading-6 text-slate-500">{t('shopDetailLoadError')}</p><Button type="button" variant="outline" leadingIcon={faRotateRight} onClick={() => { void refetch(); }}>{t('homeRetry')}</Button></div></Container></section>;
  if (!product) return <section className="bg-white-50 py-16 sm:py-20"><Container><EmptyState title={t('shopDetailNotFoundTitle')} description={t('shopDetailNotFoundDescription')} action={<Button to="/shop" variant="outline">{t('shopDetailBackToShop')}</Button>} /></Container></section>;

  const quantityInCart = cart.items.find((item) => item.productId === product.sku)?.qty ?? 0;
  const addSelectedQuantity = () => {
    cart.add(product.sku, quantityToAdd);
    openCartDrawer();
    setAnnouncement(`${t('shopCartChangedAdded')} ${quantityToAdd} × ${product.name}.`);
  };

  const addRelatedProduct = (sku: string) => {
    cart.add(sku);
    openCartDrawer();
  };

  return <>
    <div className="bg-white-50">
      <section className="border-b border-mist-100 bg-white py-5 sm:py-6">
        <Container>
          <nav aria-label={t('shopDetailBreadcrumb')} className="flex flex-wrap items-center gap-2 font-mono text-[10px] font-medium uppercase tracking-[0.1em] text-slate-500">
            <Link to="/" className="rounded hover:text-teal-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500">{t('packagesBreadcrumbHome')}</Link>
            <FontAwesomeIcon icon={faChevronRight} aria-hidden="true" className="text-[9px]" />
            <Link to="/shop" className="rounded hover:text-teal-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500">{t('navShop')}</Link>
            <FontAwesomeIcon icon={faChevronRight} aria-hidden="true" className="text-[9px]" />
            <span aria-current="page" className="max-w-full truncate text-ink-900">{product.name}</span>
          </nav>
        </Container>
      </section>

      <section aria-labelledby="shop-product-title" className="py-8 sm:py-12 lg:py-16">
        <Container>
          <p className="sr-only" aria-live="polite" aria-atomic="true">{announcement}</p>
          <div className="grid items-start gap-8 lg:grid-cols-2 lg:gap-12">
            <div className="min-w-0">
              <div className="aspect-[4/3] overflow-hidden rounded-2xl border border-mist-100 bg-white p-3 shadow-sm sm:p-5">
                <ProductImage product={product} fit="contain" className="rounded-xl" />
              </div>
              <p className="mt-3 font-mono text-[9px] font-medium uppercase tracking-[0.12em] text-slate-500">{t('shopDetailImageNote')}</p>
            </div>

            <div className="min-w-0 space-y-6 lg:py-1">
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-slate-500">{t('shopDetailSku')}: {product.sku}</p>
                  <span className={`inline-flex min-h-8 items-center rounded-full px-3 py-1 text-xs font-semibold ${product.stock > 0 ? 'bg-status-collected-bg text-status-collected-text' : 'bg-status-missed-bg text-status-missed-text'}`}>
                    {product.stock > 0 ? t('shopDetailInStock') : t('shopDetailOutOfStock')}
                  </span>
                </div>
                <h1 id="shop-product-title" className="font-display text-3xl font-semibold leading-tight tracking-[-0.035em] text-ink-900 sm:text-4xl lg:text-5xl">{product.name}</h1>
                <p className="font-mono text-2xl font-semibold tabular-nums text-ink-900">{formatShopMoney(product.price)}</p>
                <p className="max-w-2xl text-sm leading-6 text-slate-600">{product.description}</p>
              </div>

              <div className="flex flex-col gap-3 border-y border-mist-100 py-5 sm:flex-row sm:items-center">
                <div role="group" aria-label={t('shopDetailQuantityLabel')} className="inline-flex h-12 w-fit items-center overflow-hidden rounded-xl border border-mist-100 bg-white">
                  <button type="button" aria-label={`${t('shopDecreaseQuantity')} ${product.name}`} disabled={quantityToAdd <= 1} onClick={() => setQuantityToAdd((current) => Math.max(1, current - 1))} className="grid h-12 w-11 place-items-center text-ink-900 transition-colors hover:bg-white-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-signal-500 disabled:opacity-40"><FontAwesomeIcon icon={faMinus} aria-hidden="true" /></button>
                  <output aria-live="polite" className="min-w-10 text-center font-mono text-sm tabular-nums text-ink-900">{quantityToAdd}</output>
                  <button type="button" aria-label={`${t('shopIncreaseQuantity')} ${product.name}`} disabled={quantityToAdd >= 50} onClick={() => setQuantityToAdd((current) => Math.min(50, current + 1))} className="grid h-12 w-11 place-items-center text-ink-900 transition-colors hover:bg-white-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-signal-500 disabled:opacity-40"><FontAwesomeIcon icon={faPlus} aria-hidden="true" /></button>
                </div>
                <Button type="button" variant="primary" size="lg" leadingIcon={faCartPlus} disabled={product.stock <= 0} onClick={addSelectedQuantity} className="min-h-12 flex-1 rounded-xl">
                  {product.stock > 0 ? t('shopAddToCart') : t('shopDetailOutOfStock')}
                </Button>
              </div>
              {quantityInCart > 0 && <p className="-mt-4 text-xs text-slate-500">{t('shopDetailQuantityInCart')}: <strong className="font-mono text-ink-900">{quantityInCart}</strong></p>}

              <section aria-labelledby="shop-product-suitable" className="space-y-3">
                <h2 id="shop-product-suitable" className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">{t('shopDetailSuitableFor')}</h2>
                <ul className="flex flex-wrap gap-2">
                  {product.wasteTypes.map((stream) => <li key={stream}><Link to={`/waste-guide/${stream}`} className="inline-flex min-h-10 items-center gap-2 rounded-full border border-mist-100 bg-white px-3 text-xs font-semibold text-ink-900 transition-colors hover:bg-white-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500"><span aria-hidden="true" className={`h-2.5 w-2.5 rounded-full ${streamMeta[stream].dot}`} />{t(streamMeta[stream].label)}</Link></li>)}
                </ul>
              </section>

              <dl className="overflow-hidden rounded-2xl border border-mist-100 bg-white text-sm">
                <div className="flex flex-wrap justify-between gap-2 border-b border-mist-100 px-4 py-3 sm:px-5"><dt className="text-slate-500">{t('shopDetailProductType')}</dt><dd className="font-semibold text-ink-900">{t(categoryKeys[product.category])}</dd></div>
                <div className="flex flex-wrap justify-between gap-2 px-4 py-3 sm:px-5"><dt className="text-slate-500">{t('shopDetailProductCode')}</dt><dd className="font-mono text-xs font-medium text-ink-900">{product.sku}</dd></div>
              </dl>

              <div className="flex items-start gap-3 rounded-xl border border-mist-100 bg-white px-4 py-4 text-sm leading-6 text-ink-900">
                <FontAwesomeIcon icon={faTruckFast} aria-hidden="true" className="mt-1 text-teal-700" />
                <span>{t('shopDetailDeliveryNote')}</span>
              </div>
            </div>
          </div>
        </Container>
      </section>

      <section aria-labelledby="shop-related-heading" className="border-t border-mist-100 bg-white py-10 sm:py-14 lg:py-16">
        <Container>
          <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
            <div><p className="font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-teal-700">{t('shopRelatedEyebrow')}</p><h2 id="shop-related-heading" className="mt-1 font-display text-2xl font-semibold text-ink-900 sm:text-3xl">{t('shopRelatedHeading')}</h2></div>
            <Link to="/shop" className="inline-flex min-h-10 items-center gap-2 rounded px-2 text-xs font-semibold text-teal-700 hover:text-ink-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500">{t('shopDetailBackToShop')}<FontAwesomeIcon icon={faArrowRight} aria-hidden="true" /></Link>
          </div>
          {related.length ? <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((item) => <RelatedProduct key={item.sku} product={item} onAdd={() => addRelatedProduct(item.sku)} />)}
          </ul> : <EmptyState title={t('shopRelatedEmptyTitle')} description={t('shopRelatedSuppliesEmpty')} />}
        </Container>
      </section>
    </div>

  </>;
}

function RelatedProduct({ product, onAdd }: { product: ProductPublicDTO; onAdd: () => void }) {
  const stream = product.wasteTypes[0];
  return <li className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-mist-100 bg-white shadow-sm transition-shadow hover:shadow-md">
    <Link to={`/shop/${product.slug}`} className="group block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-signal-500">
      <div className="aspect-[4/3] overflow-hidden bg-white-50 p-3"><ProductImage product={product} decorative fit="contain" className="rounded-lg" /></div>
      <div className="p-4">
        {stream && <span className="inline-flex items-center gap-2 rounded-full border border-mist-100 px-3 py-1 text-[10px] font-semibold text-ink-900"><span aria-hidden="true" className={`h-2 w-2 rounded-full ${streamMeta[stream].dot}`} />{t(streamMeta[stream].label)}</span>}
        <h3 className="mt-3 font-display text-base font-semibold text-ink-900 group-hover:text-teal-700">{product.name}</h3>
      </div>
    </Link>
    <div className="mt-auto grid gap-3 border-t border-mist-100 px-4 py-3">
      <span className="font-mono text-xs font-semibold tabular-nums text-ink-900">{formatShopMoney(product.price)}</span>
      <Button type="button" variant="primary" size="sm" leadingIcon={faCartPlus} onClick={onAdd} aria-label={`${t('shopAddToCart')}: ${product.name}`} className="min-h-10 w-full">{t('shopAddToCart')}</Button>
    </div>
  </li>;
}

function DetailLoading() {
  return <section role="status" aria-label={t('shopDetailLoading')} aria-busy="true" className="bg-white-50 py-8 sm:py-12">
    <Container>
      <Skeleton shape="text" className="mb-7 w-56" />
      <div className="grid gap-8 lg:grid-cols-2 lg:gap-12"><Skeleton className="aspect-[4/3] w-full rounded-2xl" /><div className="grid content-start gap-5"><Skeleton shape="text" className="w-1/3" /><Skeleton shape="text" className="h-12 w-5/6" /><Skeleton shape="text" className="h-8 w-1/4" /><Skeleton className="h-24 rounded-xl" /><Skeleton className="h-12 rounded-xl" /><Skeleton className="h-28 rounded-2xl" /></div></div>
    </Container>
  </section>;
}
