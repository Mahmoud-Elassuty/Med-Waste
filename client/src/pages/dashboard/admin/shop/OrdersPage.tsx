import { Link } from 'react-router-dom';
import { formatCatalogMoney, ORDER_STATUSES, todayInCairo, type Order } from '@medwaste/shared';
import { Card, DashboardSkeleton, ErrorState, FilterPills, ResponsiveTable, StatusBadge } from '../../../../components/dashboard';
import { EmptyState } from '../../../../components/ui/EmptyState';
import { Button } from '../../../../components/ui/Button';
import { useAdminCustomers, useAdminOrders } from '../../../../hooks/useAdminPickups';
import { filterAdminOrders, orderRanges, parseOrderFilters, type OrderRange } from '../../../../lib/admin/shop';
import { orderItemsSummary, orderStatusLabel } from '../../../../lib/customer/orders';
import { formatCustomerDate } from '../../../../lib/customer/format';
import { t } from '../../../../lib/i18n';
import { ShopHeader, ShopPagination, shopControl, shopLink, useShopFilters } from './ShopShared';

const rangeLabels = { all: 'adminShopRangeAll', today: 'adminShopRangeToday', week: 'adminShopRangeWeek', '30days': 'adminShopRangeMonth' } as const;
export function AdminOrdersPage() {
  const ordersQuery = useAdminOrders();
  const customersQuery = useAdminCustomers();
  const { filters, update, clear, state } = useShopFilters(parseOrderFilters);
  const orders = state === 'empty' ? [] : ordersQuery.data ?? [];
  const customers = customersQuery.data ?? [];
  const customerById = new Map(customers.map((customer) => [customer.id, customer]));
  const filtered = state === 'no-results' ? [] : filterAdminOrders(orders, customers, filters);
  const page = Math.min(filters.page, Math.max(1, Math.ceil(filtered.length / 10)));
  const active = filters.q || filters.status !== 'placed' || filters.range !== 'all';
  const path = (order: Order) => `/admin/shop/orders/${encodeURIComponent(order.id)}`;
  const columns = [
    { key: 'order', label: t('ordersColumnOrder'), render: (order: Order) => <Link to={path(order)} className={`${shopLink} grid after:absolute after:inset-0`}><span className="break-all font-mono text-xs">{order.number}</span><span className="mt-1 text-xs font-normal text-slate-500">{formatCustomerDate(todayInCairo(new Date(order.createdAt)))}</span></Link> },
    { key: 'facility', label: t('adminShopFacility'), render: (order: Order) => <div className="grid gap-1"><span className="text-sm font-semibold">{(order.customerId ? customerById.get(order.customerId)?.facilityName : null) ?? order.guestContact?.facility ?? t('adminShopUnavailable')}</span><span className="text-xs text-slate-500">{(order.customerId ? customerById.get(order.customerId)?.city : null) ?? order.city}</span></div> },
    { key: 'items', label: t('ordersColumnItems'), render: orderItemsSummary },
    { key: 'total', label: t('ordersColumnTotal'), render: (order: Order) => <span className="font-mono text-xs font-medium">{formatCatalogMoney(order.totalPiasters)}</span> },
    { key: 'status', label: t('ordersColumnStatus'), render: (order: Order) => <StatusBadge kind="order" status={order.status} /> },
    { key: 'open', label: t('ordersColumnOpen'), render: (order: Order) => <Link to={path(order)} className={`${shopLink} relative z-10 min-w-11 justify-center`} aria-label={`${t('ordersOpenDetails')} ${order.number}`}>→</Link> },
  ];
  return <div className="grid min-w-0 gap-6">
    <ShopHeader />
    {state === 'loading' || ordersQuery.isLoading || customersQuery.isLoading ? <DashboardSkeleton variant="table" label={t('adminShopOrdersLoading')} />
      : state === 'error' || ordersQuery.isError || customersQuery.isError ? <ErrorState title={t('adminShopOrdersError')} description={t('adminShopErrorDescription')} onRetry={() => void Promise.all([ordersQuery.refetch(), customersQuery.refetch()])} />
      : orders.length === 0 ? <Card><EmptyState headingLevel={2} title={t('adminShopOrdersEmpty')} description={t('adminShopOrdersEmptyDescription')} /></Card> : <>
        <FilterPills label={t('adminShopStatusFilter')} value={filters.status} onChange={(status) => update({ status })} options={[...ORDER_STATUSES, 'all' as const].map((status) => ({ value: status, label: `${status === 'all' ? t('adminShopAll') : t(orderStatusLabel[status])} (${status === 'all' ? orders.length : orders.filter((order) => order.status === status).length})` }))} />
        <div className="grid min-w-0 items-end gap-3 sm:grid-cols-[minmax(0,1fr)_12rem_auto]">
          <label className="grid min-w-0 gap-1 text-xs text-slate-500">{t('adminShopOrderSearch')}<input className={shopControl} value={filters.q} placeholder={t('adminShopOrderSearch')} onChange={(event) => update({ q: event.target.value })} /></label>
          <label className="grid gap-1 text-xs text-slate-500">{t('adminShopRange')}<select className={shopControl} value={filters.range} onChange={(event) => update({ range: event.target.value as OrderRange })}>{orderRanges.map((range) => <option key={range} value={range}>{t(rangeLabels[range])}</option>)}</select></label>
          {active && <Button variant="ghost" onClick={clear}>{t('adminShopClear')}</Button>}
        </div>
        {!filtered.length ? <Card><EmptyState headingLevel={2} title={t('adminShopOrdersNoResults')} description={t('adminShopNoResultsDescription')} action={<Button variant="outline" onClick={clear}>{t('adminShopClear')}</Button>} /></Card>
          : <Card className="overflow-hidden p-0 sm:p-0"><ResponsiveTable minimumTableWidth={760} caption={t('adminShopOrders')} columns={columns} rows={filtered.slice((page - 1) * 10, page * 10)} rowKey={({ id }) => id} className="[&_tbody_tr]:relative [&_tbody_tr]:hover:bg-white-50 [&_th:last-child]:w-[8%] [&_th:nth-child(3)]:w-[25%]"
            mobileRender={(order) => <Link to={path(order)} className="grid min-w-0 gap-3 rounded-lg text-ink-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500"><div className="flex flex-wrap items-center justify-between gap-2"><span className="font-mono text-xs font-semibold">{order.number}</span><StatusBadge kind="order" status={order.status} /></div><div className="flex flex-wrap justify-between gap-2 text-sm"><span>{(order.customerId ? customerById.get(order.customerId)?.facilityName : null) ?? order.guestContact?.facility ?? t('adminShopUnavailable')}</span><span className="font-mono">{formatCatalogMoney(order.totalPiasters)}</span></div><div className="text-xs text-slate-500">{orderItemsSummary(order)}</div><span className="text-xs text-slate-500">{formatCustomerDate(todayInCairo(new Date(order.createdAt)))}</span></Link>}
            footer={<ShopPagination page={page} total={filtered.length} onPage={(next) => update({ page: next })} />} /></Card>}
      </>}
  </div>;
}
