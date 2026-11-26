import { useState } from 'react';
import { faPlus } from '@fortawesome/free-solid-svg-icons';
import { formatCatalogMoney, isLowStock, LOW_STOCK_THRESHOLD, WASTE_TYPES, type Product } from '@medwaste/shared';
import { Card, DashboardSkeleton, ErrorState, ResponsiveTable, StreamChip } from '../../../../components/dashboard';
import { Button } from '../../../../components/ui/Button';
import { EmptyState } from '../../../../components/ui/EmptyState';
import { useToast } from '../../../../components/ui/Toast';
import { useAdminProducts, useSaveAdminProduct } from '../../../../hooks/useAdminShop';
import { useAdminSettings } from '../../../../hooks/useAdminPickups';
import { adminCategories, categoryLabels, filterAdminProducts, parseProductFilters, streamLabels } from '../../../../lib/admin/shop';
import { t } from '../../../../lib/i18n';
import { ProductDrawer } from './ProductDrawer';
import { ProductThumbnail, ShopHeader, ShopPagination, StockLabel, VisibilitySwitch, shopControl, shopLink, useShopFilters, visibilityTagClassName } from './ShopShared';

export function ProductsPage() {
  const productsQuery = useAdminProducts();
  const settingsQuery = useAdminSettings();
  const save = useSaveAdminProduct();
  const toast = useToast();
  const { filters, update, clear, state } = useShopFilters(parseProductFilters);
  const [editing, setEditing] = useState<Product | 'new' | null>(null);
  const [saveError, setSaveError] = useState('');
  const products = state === 'empty' ? [] : productsQuery.data ?? [];
  const lowStockThreshold = settingsQuery.data?.lowStockThreshold ?? LOW_STOCK_THRESHOLD;
  const filtered = state === 'no-results' ? [] : filterAdminProducts(products, filters, lowStockThreshold);
  const page = Math.min(filters.page, Math.max(1, Math.ceil(filtered.length / 10)));
  const lowCount = products.filter((product) => isLowStock(product, lowStockThreshold)).length;
  const active = Boolean(filters.q || filters.category || filters.stream || filters.visibility || filters.filter);
  const toggleVisibility = async (product: Product) => {
    setSaveError('');
    try { await save.mutateAsync({ id: product.id, input: { isActive: !product.isActive } }); toast.success(t('adminShopVisibilitySaved')); }
    catch { setSaveError(t('adminShopSaveError')); }
  };
  const streams = (product: Product) => <div className="flex flex-wrap gap-1">{product.wasteTypes.slice(0, 3).map((stream) => <StreamChip key={stream} stream={stream} />)}{product.wasteTypes.length > 3 && <span className="text-xs text-slate-500">{t('adminShopMoreStreams').replace('{count}', String(product.wasteTypes.length - 3))}</span>}</div>;
  const productCell = (product: Product) => <button className="flex min-h-11 w-full min-w-0 items-start gap-3 rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500" aria-label={t('adminShopEditName').replace('{name}', product.name)} onClick={() => setEditing(product)}><ProductThumbnail product={product} /><span className="grid min-w-0 gap-1"><span className="break-words text-sm font-semibold">{product.name}</span><span className="break-all font-mono text-[10px] text-slate-500">{product.sku}</span>{!product.isActive && <span className={visibilityTagClassName}>{t('adminShopHidden')}</span>}</span></button>;
  const actions = (product: Product) => <div className="flex flex-wrap gap-x-3"><button className={shopLink} onClick={() => setEditing(product)}>{t('adminShopEditAction')}</button><button disabled={save.isPending} aria-label={t(product.isActive ? 'adminShopHideName' : 'adminShopShowName').replace('{name}', product.name)} className={`${shopLink} disabled:opacity-50`} onClick={() => void toggleVisibility(product)}>{t(product.isActive ? 'adminShopHide' : 'adminShopShow')}</button></div>;
  const visible = (product: Product) => <VisibilitySwitch checked={product.isActive} name={t('adminShopSwitchName').replace('{name}', product.name)} disabled={save.isPending} onChange={() => void toggleVisibility(product)} />;
  const columns = [
    { key: 'product', label: t('adminShopProduct'), render: productCell },
    { key: 'category', label: t('adminShopCategory'), render: (product: Product) => t(categoryLabels[product.category]) },
    { key: 'streams', label: t('adminShopStreams'), render: streams },
    { key: 'price', label: t('adminShopPrice'), render: (product: Product) => <span className="font-mono text-xs">{formatCatalogMoney(product.pricePiasters)}</span> },
    { key: 'stock', label: t('adminShopStock'), render: (product: Product) => <StockLabel product={product} threshold={lowStockThreshold} /> },
    { key: 'visible', label: t('adminShopVisible'), render: visible },
    { key: 'actions', label: t('adminShopActions'), render: actions },
  ];
  const add = <Button data-shop-primary leadingIcon={faPlus} onClick={() => setEditing('new')}>{t('adminShopAdd')}</Button>;
  return <div className="grid min-w-0 gap-6">
    <ShopHeader actions={add} />
    {state === 'loading' || productsQuery.isLoading || settingsQuery.isLoading ? <DashboardSkeleton variant="table" label={t('adminShopProductsLoading')} />
      : state === 'error' || productsQuery.isError || settingsQuery.isError ? <ErrorState title={t('adminShopProductsError')} description={t('adminShopErrorDescription')} onRetry={() => { void Promise.all([productsQuery.refetch(), settingsQuery.refetch()]); }} />
      : products.length === 0 ? <Card><EmptyState headingLevel={2} title={t('adminShopProductsEmpty')} description={t('adminShopProductsEmptyDescription')} /></Card> : <>
        <div className="grid min-w-0 gap-3">
          <label className="sr-only" htmlFor="product-search">{t('adminShopProductSearch')}</label><input id="product-search" className={shopControl} placeholder={t('adminShopProductSearch')} value={filters.q} onChange={(event) => update({ q: event.target.value })} />
          <div className="grid gap-3 sm:grid-cols-3 xl:grid-cols-[1fr_1fr_1fr_auto_auto] xl:items-end">
            <label className="grid gap-1 text-xs text-slate-500">{t('adminShopCategory')}<select className={shopControl} value={filters.category} onChange={(event) => update({ category: event.target.value })}><option value="">{t('adminShopAll')}</option>{adminCategories.map((category) => <option key={category} value={category}>{t(categoryLabels[category])}</option>)}</select></label>
            <label className="grid gap-1 text-xs text-slate-500">{t('adminShopStream')}<select className={shopControl} value={filters.stream} onChange={(event) => update({ stream: event.target.value })}><option value="">{t('adminShopAll')}</option>{WASTE_TYPES.map((stream) => <option key={stream} value={stream}>● {t(streamLabels[stream])}</option>)}</select></label>
            <label className="grid gap-1 text-xs text-slate-500">{t('adminShopVisibility')}<select className={shopControl} value={filters.visibility} onChange={(event) => update({ visibility: event.target.value })}><option value="">{t('adminShopAll')}</option><option value="visible">{t('adminShopVisible')}</option><option value="hidden">{t('adminShopHidden')}</option></select></label>
            <Button variant={filters.filter ? 'secondary' : 'outline'} aria-pressed={Boolean(filters.filter)} onClick={() => update({ filter: filters.filter ? '' : 'low-stock' })}>{t('adminShopLowStock').replace('{count}', String(lowCount))}{filters.filter && <span aria-hidden="true">×</span>}</Button>
            {active && <Button variant="ghost" onClick={clear}>{t('adminShopClear')}</Button>}
          </div>
        </div>
        {saveError && <p role="alert" className="text-sm text-status-cancelled">{saveError}</p>}
        {filtered.length === 0 ? <Card><EmptyState headingLevel={2} title={t('adminShopProductsNoResults')} description={t('adminShopNoResultsDescription')} action={<Button variant="outline" onClick={clear}>{t('adminShopClear')}</Button>} /></Card>
          : <Card className="overflow-hidden p-0 sm:p-0"><ResponsiveTable minimumTableWidth={880} caption={t('adminShopProducts')} columns={columns} rows={filtered.slice((page - 1) * 10, page * 10)} rowKey={({ id }) => id} onRowClick={setEditing}
            className="[&_th:first-child]:w-[26%] [&_th:nth-child(3)]:w-[21%] [&_th:nth-child(6)]:w-[9%]"
            mobileRender={(product) => <div className="grid gap-3">{productCell(product)}<div className="flex flex-wrap items-center justify-between gap-2"><span className="text-xs text-slate-500">{t(categoryLabels[product.category])}</span><span className="font-mono text-sm">{formatCatalogMoney(product.pricePiasters)}</span></div>{streams(product)}<div className="flex flex-wrap items-center justify-between gap-3"><StockLabel product={product} threshold={lowStockThreshold} />{visible(product)}{actions(product)}</div></div>}
            footer={<ShopPagination page={page} total={filtered.length} onPage={(next) => update({ page: next })} />} /></Card>}
      </>}
    {editing && <ProductDrawer product={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} />}
  </div>;
}
