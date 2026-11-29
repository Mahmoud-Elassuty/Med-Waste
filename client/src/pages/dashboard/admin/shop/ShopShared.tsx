import { useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { isLowStock, isOutOfStock, LOW_STOCK_THRESHOLD, piastersToEgp, type Product } from '@medwaste/shared';
import { ProductImage } from '../../../../components/shop/ShopProductCard';
import { Button } from '../../../../components/ui/Button';
import { PageHeader } from '../../../../components/dashboard';
import { useAdminOrders } from '../../../../hooks/useAdminPickups';
import { useAdminProducts } from '../../../../hooks/useAdminShop';
import { adminShopParams, type ProductFilters, type OrderFilters } from '../../../../lib/admin/shop';
import { cn } from '../../../../lib/cn';
import { t } from '../../../../lib/i18n';

export const shopControl = 'min-h-11 w-full min-w-0 rounded-xl border border-mist-100 bg-white px-3 py-2 text-sm text-ink-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500';
export const shopLink = 'inline-flex min-h-11 items-center rounded-lg text-sm font-semibold text-teal-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500';
export const visibilityTagClassName = 'w-fit rounded bg-mist-100 px-2 py-1 text-[10px] text-ink-900';
export const stockTagClassNames = {
  low: 'rounded-full bg-status-scheduled/10 px-2 py-1 text-[10px] font-semibold text-ink-900',
  out: 'rounded-full bg-status-cancelled/10 px-2 py-1 text-[10px] font-semibold text-status-stock-out-text',
  hidden: 'rounded-full bg-mist-100 px-2 py-1 text-[10px] font-semibold text-ink-900',
} as const;
export function useShopFilters<T extends ProductFilters | OrderFilters>(parse: (params: URLSearchParams) => T) {
  const [params, setParams] = useSearchParams();
  const filters = parse(params);
  const rawState = params.get('state');
  const state = import.meta.env.VITE_USE_MOCK === 'true' ? rawState : null;
  const normalized = adminShopParams(filters, state).toString();
  useEffect(() => { if (normalized !== params.toString()) setParams(normalized, { replace: true }); }, [normalized, params, setParams]);
  const update = (next: Partial<T>) => setParams(adminShopParams({ ...filters, page: 1, ...next }, state), { replace: true });
  const clear = () => setParams(adminShopParams(parse(new URLSearchParams()), state), { replace: true });
  return { filters, update, clear, state };
}
export function useDialogFocusReturn() {
  const [opener] = useState(() => document.activeElement instanceof HTMLElement ? document.activeElement : null);
  useEffect(() => () => { window.setTimeout(() => {
    const target = opener?.isConnected && opener !== document.body ? opener : document.querySelector<HTMLElement>('[data-shop-primary]');
    target?.focus();
  }, 0); }, [opener]);
}
export function ShopHeader({ actions }: { actions?: ReactNode }) {
  const { pathname } = useLocation();
  const ordersActive = pathname.startsWith('/admin/shop/orders');
  const products = useAdminProducts();
  const orders = useAdminOrders();
  return <div className="grid min-w-0 gap-5">
    <PageHeader title={t('navShop')} showTitle={false} subtitle={t(ordersActive ? 'adminShopOrdersSubtitle' : 'adminShopSubtitle')} actions={actions} />
    <nav aria-label={t('adminShopTabs')} className="flex gap-5 border-b border-mist-100">
      {[{ to: '/admin/shop', label: t('adminShopProducts'), count: products.data?.length, active: !ordersActive }, { to: '/admin/shop/orders', label: t('adminShopOrders'), count: orders.data?.filter(({ status }) => status === 'placed').length, active: ordersActive }].map((tab) => <Link key={tab.to} to={tab.to} aria-label={`${tab.label} ${tab.count ?? ''}`} aria-current={tab.active ? 'page' : undefined} className={cn('flex min-h-12 items-center gap-2 border-b-2 px-1 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500', tab.active ? 'border-teal-700 text-teal-700' : 'border-transparent text-slate-500')}>
        {tab.label}<span className="rounded-full bg-mist-100 px-2 py-0.5 font-mono text-[10px] text-ink-900">{tab.count ?? '—'}</span>
      </Link>)}
    </nav>
  </div>;
}
export function ProductThumbnail({ product }: { product: Product }) {
  return <div className="aspect-[4/3] w-16 shrink-0 overflow-hidden rounded-lg bg-white-50"><ProductImage product={{ ...product, price: piastersToEgp(product.pricePiasters) }} decorative fit="contain" /></div>;
}
export function StockLabel({ product, threshold = LOW_STOCK_THRESHOLD }: { product: Product; threshold?: number }) {
  const label = !product.isActive ? t('adminShopHidden') : isOutOfStock(product, threshold) ? t('adminShopOut') : isLowStock(product, threshold) ? t('adminShopLow') : null;
  const tagClassName = !product.isActive ? stockTagClassNames.hidden : isOutOfStock(product, threshold) ? stockTagClassNames.out : stockTagClassNames.low;
  return <span className="flex flex-wrap items-center gap-2"><span className="font-mono tabular-nums">{product.stock}</span>{label && <span className={tagClassName}>{label}</span>}</span>;
}
export function VisibilitySwitch({ checked, name, onChange, disabled }: { checked: boolean; name: string; onChange: () => void; disabled?: boolean }) {
  return <button type="button" role="switch" aria-checked={checked} aria-label={name} onClick={onChange} disabled={disabled} className="inline-flex min-h-11 min-w-11 items-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500 disabled:opacity-50">
    <span className={cn('inline-flex h-6 w-11 items-center rounded-full border px-0.5 transition-colors motion-reduce:transition-none', checked ? 'border-teal-700 bg-teal-700' : 'border-slate-500 bg-white-50')}><span className={cn('h-4 w-4 rounded-full transition-transform motion-reduce:transition-none', checked ? 'translate-x-5 bg-white' : 'bg-slate-500')} /></span>
  </button>;
}
export function ShopPagination({ page, total, onPage }: { page: number; total: number; onPage: (page: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / 10));
  return <div className="flex flex-wrap items-center justify-between gap-3 border-t border-mist-100 p-4">
    <p aria-live="polite" className="text-xs text-slate-500">{t('adminShopShowing').replace('{start}', String((page - 1) * 10 + 1)).replace('{end}', String(Math.min(page * 10, total))).replace('{total}', String(total))}</p>
    <div className="flex items-center gap-2"><Button variant="ghost" disabled={page === 1} onClick={() => onPage(page - 1)}>{t('pickupPrevious')}</Button><span className="font-mono text-xs">{t('ordersPageCount').replace('{page}', String(page)).replace('{pages}', String(pages))}</span><Button variant="ghost" disabled={page === pages} onClick={() => onPage(page + 1)}>{t('pickupNext')}</Button></div>
  </div>;
}
