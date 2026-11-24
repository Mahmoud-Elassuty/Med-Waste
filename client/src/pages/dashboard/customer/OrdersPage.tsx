import { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import type { Order, OrderStatus } from '@medwaste/shared';
import { Button } from '../../../components/ui/Button';
import { EmptyState } from '../../../components/ui/EmptyState';
import { Card, CardHeading, DashboardSkeleton, ErrorState, PageHeader, ResponsiveTable, StatCard, StatusBadge, Timeline } from '../../../components/dashboard';
import { useOrders, useProfile } from '../../../hooks/useCustomerData';
import { formatCustomerDate } from '../../../lib/customer/format';
import { formatMoneyPiasters } from '@medwaste/shared';
import { t, type TranslationKey } from '../../../lib/i18n';

const pageSize = 8;
const orderStatusLabel: Record<OrderStatus, TranslationKey> = {
  placed: 'customerStatusPlaced', confirmed: 'customerStatusConfirmed', delivered: 'customerStatusDelivered', cancelled: 'statusCancelled',
};

function forcedState(search: string): 'loading' | 'empty' | 'error' | null {
  if (!import.meta.env.DEV) return null;
  const state = new URLSearchParams(search).get('state');
  return state === 'loading' || state === 'empty' || state === 'error' ? state : null;
}

function orderItemsSummary(order: Order) {
  const names = order.items.slice(0, 2).map(({ name }) => name);
  const extra = order.items.length - names.length;
  return <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
    {names.map((name, index) => <span key={`${name}-${index}`} className="break-words">{name}</span>)}
    {extra > 0 && <span className="font-medium text-slate-500">{t('ordersMoreItems').replace('{count}', String(extra))}</span>}
  </span>;
}

function deliveredAt(order: Order) {
  return order.statusHistory
    .filter(({ to }) => to === 'delivered')
    .sort((left, right) => Date.parse(left.timestamp) - Date.parse(right.timestamp))
    .at(-1)?.timestamp ?? order.updatedAt;
}

export function OrdersPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const ordersQuery = useOrders();
  const [page, setPage] = useState(1);
  const forced = forcedState(location.search);
  const orders = useMemo(() => (forced === 'empty' ? [] : [...(ordersQuery.data ?? [])].sort((left, right) => Date.parse(right.createdAt) - Date.parse(left.createdAt))), [forced, ordersQuery.data]);
  const pageCount = Math.max(1, Math.ceil(orders.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const visibleOrders = orders.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const openCount = orders.filter(({ status }) => status === 'placed' || status === 'confirmed').length;
  const delivered = [...orders].filter(({ status }) => status === 'delivered').sort((left, right) => Date.parse(deliveredAt(right)) - Date.parse(deliveredAt(left)))[0];
  const now = new Date();
  const thisMonthTotal = orders.filter(({ createdAt }) => {
    const date = new Date(createdAt);
    return date.getUTCFullYear() === now.getUTCFullYear() && date.getUTCMonth() === now.getUTCMonth();
  }).reduce((sum, order) => sum + order.totalPiasters, 0);
  const retry = () => { void ordersQuery.refetch(); };

  if (forced === 'loading' || (forced !== 'error' && forced !== 'empty' && ordersQuery.isLoading)) {
    return <DashboardSkeleton variant="table" label={t('ordersLoading')} />;
  }
  if (forced === 'error' || ordersQuery.isError) {
    return <div className="grid min-w-0 gap-6"><PageHeader title={t('ordersTitle')} subtitle={t('ordersSubtitle')} showTitle={false} /><ErrorState title={t('ordersErrorTitle')} description={t('ordersErrorDescription')} onRetry={retry} /></div>;
  }

  const columns = [
    { key: 'order', label: t('ordersColumnOrder'), render: (order: Order) => <Link to={`/app/orders/${encodeURIComponent(order.id)}`} className="inline-grid min-h-11 content-center rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500"><span className="font-mono text-xs font-medium text-ink-900">{order.number}</span><span className="mt-1 text-xs text-slate-500">{formatCustomerDate(order.createdAt)}</span></Link> },
    { key: 'items', label: t('ordersColumnItems'), render: orderItemsSummary },
    { key: 'total', label: t('ordersColumnTotal'), render: (order: Order) => <span className="font-semibold tabular-nums">{formatMoneyPiasters(order.totalPiasters)}</span> },
    { key: 'status', label: t('ordersColumnStatus'), render: (order: Order) => <StatusBadge kind="order" status={order.status} /> },
    { key: 'open', label: t('ordersColumnOpen'), render: (order: Order) => <Link to={`/app/orders/${encodeURIComponent(order.id)}`} aria-label={`${t('ordersOpenDetails')} ${order.number}`} className="inline-grid h-11 w-11 place-items-center rounded-full text-teal-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500"><span aria-hidden="true">→</span></Link> },
  ] as const;

  return <div className="grid min-w-0 gap-6 sm:gap-7">
    <PageHeader title={t('ordersTitle')} subtitle={t('ordersSubtitle')} showTitle={false} actions={<Button to="/shop" variant="primary">{t('ordersSuppliesAction')}</Button>} />
    <section aria-label={t('ordersSummary')} className="grid min-w-0 gap-4 md:grid-cols-3">
      <StatCard level={2} id="open-orders" label={t('ordersOpenCount')} value={String(openCount)} detail={t('ordersOpenCountDetail')} />
      <StatCard level={2} id="last-delivered" label={t('ordersLastDelivered')} value={delivered?.number ?? t('ordersNoDeliveredValue')} detail={delivered ? formatCustomerDate(deliveredAt(delivered)) : t('ordersNoDeliveredDetail')} />
      <StatCard level={2} id="month-total" label={t('ordersThisMonth')} value={formatMoneyPiasters(thisMonthTotal)} detail={t('ordersMonthTotalDetail')} />
    </section>
    {orders.length === 0
      ? <Card><EmptyState headingLevel={2} title={t('ordersEmptyTitle')} description={t('ordersEmptyDescription')} action={<Button to="/shop" variant="primary">{t('ordersBrowseSupplies')}</Button>} /></Card>
      : <Card className="grid min-w-0 gap-4 p-0 sm:p-0">
        <div className="px-5 pt-5 sm:px-6 sm:pt-6"><CardHeading level={2} title={t('ordersHistoryHeading')} /></div>
        <ResponsiveTable caption={t('ordersTableCaption')} columns={columns} rows={visibleOrders} rowKey={({ id }) => id} rowLabel={({ number }) => `${t('ordersRow')} ${number}`} onRowClick={(order) => navigate(`/app/orders/${encodeURIComponent(order.id)}`)} footer={<div className="flex flex-wrap items-center justify-between gap-3"><p aria-live="polite" className="text-xs text-slate-500">{t('ordersShowingRange').replace('{start}', String((currentPage - 1) * pageSize + 1)).replace('{end}', String(Math.min(currentPage * pageSize, orders.length))).replace('{total}', String(orders.length))}</p><div className="flex items-center gap-2"><Button type="button" variant="outline" size="sm" disabled={currentPage <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))}>{t('pickupPrevious')}</Button><span className="min-w-20 text-center font-mono text-[10px] text-slate-500">{t('ordersPageCount').replace('{page}', String(currentPage)).replace('{pages}', String(pageCount))}</span><Button type="button" variant="outline" size="sm" disabled={currentPage >= pageCount} onClick={() => setPage((value) => Math.min(pageCount, value + 1))}>{t('pickupNext')}</Button></div></div>} />
      </Card>}
  </div>;
}

function OrderNotFound() {
  return <Card><EmptyState headingLevel={2} title={t('ordersNotFoundTitle')} description={t('ordersNotFoundDescription')} action={<Button to="/app/orders" variant="primary">{t('ordersBackToList')}</Button>} /></Card>;
}

export function OrderDetailPage() {
  const { id = '' } = useParams();
  const location = useLocation();
  const ordersQuery = useOrders();
  const profileQuery = useProfile();
  const forced = forcedState(location.search);
  const retry = () => { void Promise.all([ordersQuery.refetch(), profileQuery.refetch()]); };
  if (forced === 'loading' || (forced !== 'error' && forced !== 'empty' && (ordersQuery.isLoading || profileQuery.isLoading))) {
    return <DashboardSkeleton variant="overview" label={t('ordersDetailLoading')} />;
  }
  if (forced === 'error' || ordersQuery.isError || profileQuery.isError) {
    return <div className="grid min-w-0 gap-6"><PageHeader title={t('ordersTitle')} showTitle={false} /><ErrorState title={t('ordersDetailErrorTitle')} description={t('ordersDetailErrorDescription')} onRetry={retry} /></div>;
  }
  const order = forced === 'empty' ? undefined : ordersQuery.data?.find((candidate) => candidate.id === id);
  if (!order) return <div className="grid min-w-0 gap-6"><PageHeader title={t('ordersTitle')} showTitle={false} /><OrderNotFound /></div>;

  const history = [...order.statusHistory].sort((left, right) => Date.parse(left.timestamp) - Date.parse(right.timestamp));
  const timeline = history.map((event, index) => ({
    id: event.id,
    label: t(orderStatusLabel[event.to]),
    description: formatCustomerDate(event.timestamp),
    state: event.to === 'cancelled' ? 'cancelled' as const : index === history.length - 1 ? 'current' as const : 'done' as const,
    current: index === history.length - 1,
    stateLabel: orderStatusLabel[event.to],
  }));
  const address = order.shippingAddress || profileQuery.data?.address || t('ordersAddressUnavailable');
  const city = order.city || profileQuery.data?.city || '';

  return <div className="grid min-w-0 gap-6 sm:gap-7">
    <PageHeader title={t('ordersTitle')} showTitle={false} subtitle={t('ordersDetailSubtitle')} />
    <Link to="/app/orders" className="inline-flex min-h-11 w-fit items-center gap-2 rounded-lg px-2 text-sm font-semibold text-teal-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500"><span aria-hidden="true">←</span>{t('ordersBackToList')}</Link>
    <Card className="grid min-w-0 gap-5">
      <div className="flex min-w-0 flex-wrap items-start justify-between gap-4">
        <div className="min-w-0"><p className="font-mono text-xs font-medium tracking-wide text-ink-900">{order.number}</p><p className="mt-2 text-sm text-slate-500">{t('ordersPlacedOn').replace('{date}', formatCustomerDate(order.createdAt))}</p></div>
        <StatusBadge kind="order" status={order.status} />
      </div>
      <div className="grid min-w-0 gap-4 border-t border-mist-100 pt-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(16rem,1fr)]">
        <section aria-labelledby="order-items-heading" className="grid min-w-0 gap-4">
          <CardHeading level={2} titleId="order-items-heading" title={t('ordersItemsHeading')} />
          <ul className="grid min-w-0 divide-y divide-mist-100">
            {order.items.map((item) => {
              const lineTotal = item.unitPricePiasters * item.quantity;
              return <li key={item.id} className="grid min-w-0 gap-2 py-4 first:pt-0 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                <div className="min-w-0"><p className="break-words text-sm font-semibold text-ink-900">{item.name}</p><p className="mt-1 font-mono text-[10px] text-slate-500">{t('ordersQuantityPrice').replace('{quantity}', String(item.quantity)).replace('{price}', formatMoneyPiasters(item.unitPricePiasters))}</p></div>
                <p className="font-mono text-sm font-medium tabular-nums text-ink-900">{formatMoneyPiasters(lineTotal)}</p>
              </li>;
            })}
          </ul>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-mist-100 pt-4"><span className="text-sm font-semibold text-ink-900">{t('ordersTotal')}</span><strong className="font-display text-xl tabular-nums text-ink-900">{formatMoneyPiasters(order.totalPiasters)}</strong></div>
        </section>
        <section aria-labelledby="order-address-heading" className="grid content-start gap-3 rounded-xl bg-white-50 p-4">
          <CardHeading level={2} titleId="order-address-heading" title={t('ordersDeliveryAddress')} />
          <address className="not-italic text-sm leading-6 text-slate-500">{address}{city && <><br />{city}</>}</address>
        </section>
      </div>
    </Card>
    <Card className="grid min-w-0 gap-4"><CardHeading level={2} title={t('ordersTimelineHeading')} /><Timeline items={timeline} label={t('ordersTimelineHeading')} /></Card>
  </div>;
}
