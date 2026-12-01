import * as Dialog from '@radix-ui/react-dialog';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faTrashCan, faXmark } from '@fortawesome/free-solid-svg-icons';
import type { ProductPublicDTO } from '@medwaste/shared';
import type { CartItem } from '../../lib/cart';
import { calculateCartSubtotal, formatShopMoney, getCartSuggestions } from '../../lib/shop/logic';
import { t } from '../../lib/i18n';
import { Button } from '../ui/Button';
import { EmptyState } from '../ui/EmptyState';
import { CartQuantityControl } from './CartQuantityControl';
import { ProductImage } from './ShopProductCard';

export function CartDrawer({ open, onOpenChange, items, products, onAdd, onSetQuantity, onRemove, onClear, loading = false, error = false, onRetry }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  items: readonly CartItem[];
  products: readonly ProductPublicDTO[];
  onAdd: (product: ProductPublicDTO) => void;
  onSetQuantity: (product: ProductPublicDTO, quantity: number) => void;
  onRemove: (product: ProductPublicDTO) => void;
  onClear: () => void;
  loading?: boolean;
  error?: boolean;
  onRetry?: () => void;
}) {
  const rows = items.flatMap((item) => {
    const product = products.find(({ sku }) => sku === item.productId);
    return product ? [{ item, product }] : [];
  });
  const count = items.reduce((total, item) => total + item.qty, 0);
  const suggestions = getCartSuggestions(items, products);

  return <Dialog.Root open={open} onOpenChange={onOpenChange}>
    <Dialog.Portal>
      <Dialog.Overlay className="fixed inset-0 z-50 bg-ink-900/50 backdrop-blur-[2px]" />
      <Dialog.Content data-cart-drawer className="fixed inset-y-0 right-0 z-50 flex h-[100dvh] w-full max-w-[480px] flex-col border-l border-mist-100 bg-white shadow-xl focus:outline-none">
        <header className="flex shrink-0 items-start justify-between gap-4 border-b border-mist-100 px-5 py-5 sm:px-6">
          <div>
            <p className="font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-slate-500">{t('shopBannerEyebrow')}</p>
            <Dialog.Title className="mt-1 font-display text-2xl font-semibold text-ink-900">{t('shopCartTitle')} <span className="font-sans text-base font-medium text-slate-500">({count})</span></Dialog.Title>
            <Dialog.Description className="sr-only">{t('shopCartDescription')}</Dialog.Description>
            {items.length > 0 && <button type="button" onClick={onClear} className="mt-2 inline-flex min-h-9 items-center gap-2 rounded-lg px-2 text-xs font-semibold text-slate-500 transition-colors hover:bg-red-50 hover:text-waste-infectious focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500">
              <FontAwesomeIcon icon={faTrashCan} aria-hidden="true" />{t('shopClearCart')}
            </button>}
          </div>
          <Dialog.Close aria-label={t('shopCloseCart')} className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-mist-100 text-ink-900 transition-colors hover:bg-white-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500">
            <FontAwesomeIcon icon={faXmark} aria-hidden="true" />
          </Dialog.Close>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4 sm:px-6">
          {loading ? <div role="status" aria-label={t('shopCartLoading')} aria-busy="true" className="grid gap-5 py-3">
            {Array.from({ length: 3 }, (_, index) => <div key={index} className="flex gap-3 border-b border-mist-100 pb-5">
              <div className="h-16 w-20 animate-pulse rounded-lg bg-mist-100 motion-reduce:animate-none" />
              <div className="grid flex-1 content-start gap-3"><div className="h-4 w-3/4 animate-pulse rounded bg-mist-100 motion-reduce:animate-none" /><div className="h-3 w-1/3 animate-pulse rounded bg-mist-100 motion-reduce:animate-none" /><div className="h-10 w-36 animate-pulse rounded-lg bg-mist-100 motion-reduce:animate-none" /></div>
            </div>)}
          </div> : error ? <div role="alert" className="grid justify-items-center gap-4 px-3 py-12 text-center"><p className="text-sm leading-6 text-slate-500">{t('shopCartLoadError')}</p>{onRetry && <Button type="button" variant="outline" onClick={onRetry}>{t('homeRetry')}</Button>}</div> : rows.length === 0 ? <EmptyState title={t('shopCartEmptyTitle')} description={t('shopCartEmptyDescription')} /> : <>
            <ul className="divide-y divide-mist-100">
              {rows.map(({ item, product }) => {
                const lineTotal = calculateCartSubtotal([item], [product]);
                return <li key={product.sku} className="flex gap-3 py-4 first:pt-0">
                  <div className="h-16 w-20 shrink-0 overflow-hidden rounded-lg bg-white-50">
                    <ProductImage product={product} decorative />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-display text-base font-semibold leading-tight text-ink-900">{product.name}</p>
                    <p className="mt-1 font-mono text-[10px] uppercase tracking-wide text-slate-500">{product.sku}</p>
                    <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500">
                      <span>{t('shopUnitPrice')}: {formatShopMoney(product.price)}</span>
                      <span>{t('shopLineTotal')}: <strong className="text-ink-900">{formatShopMoney(lineTotal)}</strong></span>
                    </div>
                    <div className="mt-3 flex flex-wrap items-center gap-3">
                      <CartQuantityControl
                        product={product}
                        quantity={item.qty}
                        onAdd={() => onAdd(product)}
                        onSetQuantity={(quantity) => onSetQuantity(product, quantity)}
                        compact
                      />
                      <button type="button" onClick={() => onRemove(product)} className="inline-flex min-h-11 items-center gap-2 rounded px-2 text-xs font-semibold text-slate-500 transition-colors hover:text-waste-infectious focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500">
                        <FontAwesomeIcon icon={faTrashCan} aria-hidden="true" />{t('shopRemoveProduct')}
                        <span className="sr-only"> {product.name}</span>
                      </button>
                    </div>
                  </div>
                </li>;
              })}
            </ul>
            {suggestions.length > 0 && <section aria-labelledby="shop-complete-set-heading" className="mt-5 rounded-2xl border border-mist-100 bg-white-50 p-4">
              <h3 id="shop-complete-set-heading" className="font-display text-lg font-semibold text-ink-900">{t('shopCompleteSet')}</h3>
              <ul className="mt-3 grid gap-3">
                {suggestions.map((product) => <li key={product.sku} className="flex items-center justify-between gap-3 rounded-xl bg-white p-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-ink-900">{product.name}</p>
                    <p className="mt-1 font-mono text-xs text-slate-500">{formatShopMoney(product.price)}</p>
                  </div>
                  <CartQuantityControl
                    product={product}
                    quantity={items.find((item) => item.productId === product.sku)?.qty ?? 0}
                    onAdd={() => onAdd(product)}
                    onSetQuantity={(quantity) => onSetQuantity(product, quantity)}
                    compact
                  />
                </li>)}
              </ul>
            </section>}
          </>}
        </div>

        {!loading && !error && <footer className="grid shrink-0 gap-4 border-t border-mist-100 bg-white-50 px-5 py-5 sm:px-6">
          <div className="flex items-center justify-between gap-4">
            <span className="text-sm font-medium text-slate-500">{t('shopSubtotal')}</span>
            <strong data-testid="shop-cart-subtotal" className="font-display text-xl tabular-nums text-ink-900">{formatShopMoney(calculateCartSubtotal(items, products))}</strong>
          </div>
          <Button to="/checkout" onClick={() => onOpenChange(false)} disabled={rows.length === 0} variant="primary" className="min-h-12 w-full rounded-xl text-ink-900">{t('shopCheckout')}</Button>
        </footer>}
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}
