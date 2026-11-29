import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { formatCatalogMoney, todayInCairo, type OrderAction, type OrderItem } from '@medwaste/shared';
import { Button } from '../../../../components/ui/Button';
import { EmptyState } from '../../../../components/ui/EmptyState';
import { Card, CardHeading, DashboardSkeleton, ErrorState, ResponsiveTable, StatusBadge, Timeline } from '../../../../components/dashboard';
import { useAdminOrder } from '../../../../hooks/useAdminShop';
import { useAdminCustomer } from '../../../../hooks/useAdminPickups';
import { ApiError } from '../../../../lib/api';
import { formatCustomerDate, formatCustomerTimestamp } from '../../../../lib/customer/format';
import { orderStatusLabel } from '../../../../lib/customer/orders';
import { t } from '../../../../lib/i18n';
import { OrderActionDialog, orderActionText } from './OrderActionDialog';
import { shopLink } from './ShopShared';

export function AdminOrderDetailPage() {
  const { id = '' } = useParams();
  const [params] = useSearchParams();
  const query = useAdminOrder(id);
  const customerQuery = useAdminCustomer(query.data?.customerId ?? '');
  const [action, setAction] = useState<OrderAction | null>(null);
  const state = import.meta.env.VITE_USE_MOCK === 'true' ? params.get('state') : null;
  if (state === 'loading' || query.isLoading || (query.data?.customerId && customerQuery.isLoading)) return <DashboardSkeleton variant="overview" label={t('ordersDetailLoading')} />;
  if (state === 'empty' || query.error instanceof ApiError && query.error.code === 'NOT_FOUND') return <Card><EmptyState headingLevel={2} title={t('adminShopOrderNotFound')} description={t('adminShopOrderNotFoundDescription')} action={<Button to="/admin/shop/orders">{t('adminShopBack')}</Button>} /></Card>;
  if (state === 'error' || query.isError || (query.data?.customerId && customerQuery.isError) || !query.data) return <ErrorState title={t('ordersDetailErrorTitle')} description={t('adminShopErrorDescription')} onRetry={() => void Promise.all([query.refetch(), customerQuery.refetch()])} />;
  const order = query.data;
  const customer = customerQuery.data;
  const events = [...order.statusHistory].sort((a, b) => b.timestamp.localeCompare(a.timestamp) || order.statusHistory.indexOf(b) - order.statusHistory.indexOf(a));
  const delivered = events.find(({ to }) => to === 'delivered');
  const actions: OrderAction[] = order.status === 'placed' ? ['cancel', 'confirm'] : order.status === 'confirmed' ? ['cancel', 'deliver'] : [];
  const columns = [
    { key: 'name', label: t('adminShopProduct'), render: (item: OrderItem) => <span className="font-semibold">{item.name}</span> },
    { key: 'sku', label: t('adminShopSku'), render: (item: OrderItem) => <span className="break-all font-mono text-[10px]">{item.sku}</span> },
    { key: 'quantity', label: t('adminShopQuantityPrice'), render: (item: OrderItem) => <span className="font-mono text-xs">{t('ordersQuantityPrice').replace('{quantity}', String(item.quantity)).replace('{price}', formatCatalogMoney(item.unitPricePiasters))}</span> },
    { key: 'total', label: t('adminShopLineTotal'), render: (item: OrderItem) => <span className="font-mono text-xs">{formatCatalogMoney(item.quantity * item.unitPricePiasters)}</span> },
  ];
  return <div className="grid min-w-0 gap-6">
    <Link data-shop-primary to="/admin/shop/orders" className={`${shopLink} w-fit gap-2`}><span aria-hidden="true">←</span>{t('adminShopBack')}</Link>
    <header className="flex flex-wrap items-start justify-between gap-4"><div className="grid min-w-0 gap-3"><div className="flex flex-wrap items-center gap-3"><h2 className="break-all font-mono text-xl font-semibold">{order.number}</h2><StatusBadge kind="order" status={order.status} /></div><p className="text-sm text-slate-500">{t('adminShopPlacedOn').replace('{date}', formatCustomerDate(todayInCairo(new Date(order.createdAt))))}{delivered && <> · {t('adminShopDeliveredOn').replace('{date}', formatCustomerDate(todayInCairo(new Date(delivered.timestamp))))}</>}</p></div><div className="flex flex-wrap gap-3">{actions.map((next) => <Button key={next} data-shop-primary={next !== 'cancel' ? true : undefined} variant={next === 'cancel' ? 'outline' : 'primary'} className={next === 'cancel' ? 'border-status-cancelled text-status-cancelled' : undefined} onClick={() => setAction(next)}>{t(orderActionText[next].button)}</Button>)}</div></header>
    <div className="grid min-w-0 items-start gap-6 xl:grid-cols-[minmax(0,1.8fr)_minmax(0,1fr)]">
      <div className="grid min-w-0 gap-6"><Card className="grid min-w-0 gap-4 p-0 sm:p-0"><div className="px-5 pt-5"><CardHeading level={2} title={t('ordersItemsHeading')} /></div><ResponsiveTable caption={t('ordersItemsHeading')} columns={columns} rows={order.items} rowKey={({ id: itemId }) => itemId} />
        <div className="flex flex-wrap justify-between gap-3 border-t border-mist-100 p-5"><span className="text-sm font-semibold">{t('adminShopOrderTotal')}</span><strong className="font-mono text-lg">{formatCatalogMoney(order.totalPiasters)}</strong></div></Card>
        <Card className="grid gap-5"><CardHeading level={2} title={t('ordersTimelineHeading')} /><Timeline label={t('ordersTimelineHeading')} items={events.map((event, index) => ({ id: event.id, label: t(orderStatusLabel[event.to]), state: event.to === 'cancelled' ? 'cancelled' : index === 0 ? 'current' : 'done', current: index === 0, stateLabel: orderStatusLabel[event.to], description: [event.actorName, formatCustomerTimestamp(event.timestamp), event.note].filter(Boolean).join(' · ') }))} /></Card>
      </div>
      <div className="grid min-w-0 gap-6"><Card className="grid min-w-0 gap-4"><CardHeading level={2} title={t('adminShopCustomer')} action={customer && <Link className={shopLink} to={`/admin/customers/${encodeURIComponent(customer.id)}`}>{t('adminShopProfile')}</Link>} />
        <dl className="grid min-w-0 gap-4">{[[t('adminShopFacility'), customer?.facilityName ?? order.guestContact?.facility], [t('adminShopContact'), customer?.contactName ?? order.guestContact?.name], [t('adminShopPhone'), customer?.phone ?? order.guestContact?.phone], [t('adminShopEmail'), customer?.email ?? order.guestContact?.email]].map(([label, value]) => <div key={label} className="min-w-0"><dt className="mb-1 font-mono text-[10px] uppercase tracking-wider text-slate-500">{label}</dt><dd className="break-words text-sm text-ink-900">{value || t('adminShopUnavailable')}</dd></div>)}</dl>
      </Card><Card className="grid min-w-0 gap-4"><CardHeading level={2} title={t('adminShopDelivery')} /><dl className="grid min-w-0 gap-4"><div><dt className="mb-1 font-mono text-[10px] uppercase tracking-wider text-slate-500">{t('adminShopAddress')}</dt><dd className="break-words text-sm leading-6">{order.shippingAddress || customer?.address || t('adminShopUnavailable')}<br />{order.city || customer?.city}</dd></div><div><dt className="mb-1 font-mono text-[10px] uppercase tracking-wider text-slate-500">{t('adminShopNotes')}</dt><dd className="break-words text-sm leading-6">{order.notes || t('adminShopNoNotes')}</dd></div></dl></Card></div>
    </div>
    {action && <OrderActionDialog order={order} action={action} onClose={() => setAction(null)} />}
  </div>;
}
