import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faArrowLeft, faArrowRight, faPlus } from '@fortawesome/free-solid-svg-icons';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import type { CustomerNotification, Inquiry, Order, Pickup, Subscription } from '@medwaste/shared';
import { Button } from '../../../components/ui/Button';
import { Card, CardHeading, DashboardSkeleton, ErrorState, PageHeader, PickupDayDots, StatusBadge, UsageMeter } from '../../../components/dashboard';
import { CreatePickupDrawer } from './CreatePickupDrawer';
import { CustomerSubscriptionDialogs, type CustomerSubscriptionDialogAction } from './CustomerSubscriptionDialogs';
import { EditCustomerDrawer } from './EditCustomerDrawer';
import { useToast } from '../../../components/ui/Toast';
import {
  useAdminCustomer, useAdminCustomerSubscription, useAdminInquiries,
  useAdminManifests, useAdminOrders, useAdminPickups,
} from '../../../hooks/useAdminPickups';
import { useAdminCustomerNotifications, useSendCustomerNotification } from '../../../hooks/useNotifications';
import { usePlans } from '../../../hooks/useCustomerData';
import { estimatedOverage, usageForPeriod } from '../../../lib/customer/logic';
import { formatCustomerDate, formatCustomerTimestamp, formatKg } from '../../../lib/customer/format';
import { formatMoney } from '../../../lib/format';
import { todayInCairo } from '../../../lib/date';
import { t, type TranslationKey } from '../../../lib/i18n';

type ForcedView = 'loading' | 'empty' | 'error' | null;

function forcedView(search: string): ForcedView {
  if (import.meta.env.VITE_USE_MOCK !== 'true') return null;
  const state = new URLSearchParams(search).get('state');
  return state === 'loading' || state === 'empty' || state === 'error' ? state : null;
}

function forcedSubscription(search: string, subscription: Subscription | null | undefined): Subscription | null | undefined {
  if (import.meta.env.VITE_USE_MOCK !== 'true') return subscription;
  const status = new URLSearchParams(search).get('sub');
  if (status === 'none') return null;
  if (status === 'pending' || status === 'active' || status === 'expired' || status === 'cancelled') {
    return subscription ? { ...subscription, status } : undefined;
  }
  return subscription;
}

function timestampInCairo(value: string | null | undefined): string {
  if (!value) return t('adminCustomerNever');
  const date = new Date(value);
  if (Number.isNaN(date.valueOf())) return t('adminCustomerNever');
  return formatCustomerTimestamp(date);
}

function dateInCairo(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.valueOf())) return '';
  return formatCustomerDate(`${todayInCairo(date)}T00:00:00.000Z`);
}

function CustomerStatus({ subscription }: { subscription: Subscription | null | undefined }) {
  if (!subscription) return <span className="inline-flex min-h-7 items-center rounded-full border border-mist-100 bg-mist-100 px-3 py-1 text-xs font-semibold text-slate-500">{t('adminCustomerStatusNone')}</span>;
  return <StatusBadge kind="subscription" status={subscription.status} />;
}

function DetailNotFound() {
  return <Card><div className="grid justify-items-center gap-3 py-5 text-center"><h2 className="font-display text-2xl font-semibold text-ink-900">{t('adminCustomerNotFoundTitle')}</h2><p className="max-w-lg text-sm leading-6 text-slate-500">{t('adminCustomerNotFoundDescription')}</p><Button to="/admin/customers" variant="outline">{t('adminCustomerDetailBreadcrumb')}</Button></div></Card>;
}

function latestPickups(pickups: readonly Pickup[], customerId: string): Pickup[] {
  return pickups.filter((pickup) => pickup.customerId === customerId)
    .slice().sort((left, right) => right.createdAt.localeCompare(left.createdAt)).slice(0, 5);
}

function latestOrders(orders: readonly Order[], customerId: string): Order[] {
  return orders.filter((order) => order.customerId === customerId)
    .slice().sort((left, right) => right.createdAt.localeCompare(left.createdAt)).slice(0, 3);
}

function customerInquiries(inquiries: readonly Inquiry[], email: string): Inquiry[] {
  return inquiries.filter((inquiry) => inquiry.email.toLocaleLowerCase('en') === email.toLocaleLowerCase('en'))
    .slice().sort((left, right) => right.createdAt.localeCompare(left.createdAt)).slice(0, 3);
}

function inquiryType(type: Inquiry['type']): TranslationKey | null {
  if (type === 'contact') return 'adminCustomerInquiryContact';
  if (type === 'plan_change') return 'adminCustomerInquiryPlanChange';
  if (type === 'renewal') return 'adminCustomerInquiryRenewal';
  return null;
}

function shortInquiry(inquiry: Inquiry): string {
  if (inquiry.subject) return inquiry.subject;
  const firstLine = inquiry.message.split(/\r?\n/)[0]?.trim() ?? '';
  return firstLine.length > 100 ? `${firstLine.slice(0, 97)}…` : firstLine;
}

function subscriptionActions(subscription: Subscription | null | undefined): CustomerSubscriptionDialogAction[] {
  if (!subscription) return ['assign'];
  if (subscription.status === 'pending') return ['activate', 'cancel'];
  if (subscription.status === 'expired' || subscription.status === 'cancelled') return ['reactivate'];
  return ['extend', 'change', 'cancel'];
}

function actionLabel(action: CustomerSubscriptionDialogAction): TranslationKey {
  const labels: Record<CustomerSubscriptionDialogAction, TranslationKey> = {
    activate: 'adminCustomerActivatePlan', reactivate: 'adminCustomerReactivate', assign: 'adminCustomerAssignPlan',
    extend: 'adminCustomerExtendPeriod', change: 'adminCustomerChangePackage', cancel: 'adminCustomerCancelSubscription',
  };
  return labels[action];
}

function OrderSummaryRow({ order }: { order: Order }) {
  return <li className="grid min-w-0 gap-2 border-b border-mist-100 py-3 last:border-0 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-center">
    <div className="grid min-w-0 gap-1"><Link to={`/admin/shop/orders/${encodeURIComponent(order.id)}`} className="w-fit font-mono text-sm font-semibold text-teal-700 underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500">{order.number}</Link><span className="text-xs text-slate-500">{timestampInCairo(order.createdAt)}</span></div>
    <StatusBadge kind="order" status={order.status} />
    <span className="font-mono text-sm tabular-nums text-ink-900">{formatMoney(order.totalPiasters / 100)}</span>
  </li>;
}

function CustomerInstructions({ notifications, value, error, pending, onChange, onSubmit }: {
  notifications: readonly CustomerNotification[];
  value: string;
  error: string;
  pending: boolean;
  onChange: (value: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  return <Card className="grid min-w-0 gap-4">
    <CardHeading level={2} title={t('adminCustomerInstructionsTitle')} />
    <p className="text-sm leading-6 text-slate-500">{t('adminCustomerInstructionsDescription')}</p>
    {notifications.length ? <ol className="grid max-h-72 gap-3 overflow-y-auto">{notifications.map((item) => <li key={item.id} className="grid gap-1 border-b border-mist-100 pb-3 last:border-0">
      <p className="whitespace-pre-wrap break-words text-sm leading-6 text-ink-900">{item.text}</p>
      <p className="font-mono text-[10px] text-slate-500">{item.authorName} · {timestampInCairo(item.createdAt)} · {item.readAt ? t('adminCustomerInstructionRead') : t('adminCustomerInstructionUnread')} · {t(item.emailStatus === 'sent' ? 'adminCustomerEmailSent' : item.emailStatus === 'failed' ? 'adminCustomerEmailFailed' : item.emailStatus === 'pending' ? 'adminCustomerEmailPending' : 'adminCustomerEmailDisabled')}</p>
    </li>)}</ol> : <p className="text-sm text-slate-500">{t('adminCustomerInstructionsEmpty')}</p>}
    <form onSubmit={onSubmit} className="grid gap-2 border-t border-mist-100 pt-4">
      <label htmlFor="admin-customer-instruction" className="text-sm font-semibold text-ink-900">{t('adminCustomerInstructionsLabel')}</label>
      <textarea id="admin-customer-instruction" value={value} onChange={(event) => onChange(event.target.value)} maxLength={1000} rows={4} placeholder={t('adminCustomerInstructionsPlaceholder')} aria-invalid={Boolean(error) || undefined} aria-describedby={error ? 'admin-customer-instruction-error' : undefined} className="w-full rounded-xl border border-mist-100 px-3 py-2 text-sm text-ink-900 placeholder:text-slate-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500" />
      <p className="text-right font-mono text-[10px] text-slate-500">{value.length} / 1000</p>
      {error && <p id="admin-customer-instruction-error" role="alert" className="text-sm text-status-missed">{error}</p>}
      <Button type="submit" disabled={!value.trim() || pending} loading={pending}>{pending ? t('adminCustomerInstructionsSending') : t('adminCustomerInstructionsSend')}</Button>
    </form>
  </Card>;
}

export function CustomerDetailPage() {
  const { id = '' } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const toast = useToast();
  const [instructionText, setInstructionText] = useState('');
  const [instructionError, setInstructionError] = useState('');
  const [pickupOpen, setPickupOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [dialogAction, setDialogAction] = useState<CustomerSubscriptionDialogAction | null>(null);

  const customerQuery = useAdminCustomer(id);
  const subscriptionQuery = useAdminCustomerSubscription(id, Boolean(customerQuery.data));
  const notificationsQuery = useAdminCustomerNotifications(id, Boolean(customerQuery.data));
  const pickupsQuery = useAdminPickups();
  const manifestsQuery = useAdminManifests();
  const ordersQuery = useAdminOrders();
  const inquiriesQuery = useAdminInquiries();
  const plansQuery = usePlans();
  const sendNotification = useSendCustomerNotification();
  const forced = forcedView(location.search);

  useEffect(() => {
    if (!customerQuery.data) return;
    const params = new URLSearchParams(location.search);
    const requested = params.get('dialog');
    if (requested !== 'change' && requested !== 'extend') return;
    const action: CustomerSubscriptionDialogAction = requested === 'change' ? 'change' : 'extend';
    if (!subscriptionActions(subscriptionQuery.data).includes(action)) return;
    setDialogAction(action);
    params.delete('dialog');
    navigate({ pathname: location.pathname, search: params.toString() }, { replace: true });
  }, [customerQuery.data, location.pathname, location.search, navigate, subscriptionQuery.data]);

  const retry = () => { void Promise.all([
    customerQuery.refetch(), subscriptionQuery.refetch(), notificationsQuery.refetch(), pickupsQuery.refetch(),
    manifestsQuery.refetch(), ordersQuery.refetch(), inquiriesQuery.refetch(), plansQuery.refetch(),
  ]); };

  const subscription = forcedSubscription(location.search, subscriptionQuery.data);
  const plan = useMemo(() => plansQuery.data?.find(({ code }) => code === subscription?.packageId), [plansQuery.data, subscription?.packageId]);

  if (forced === 'loading' || (forced !== 'error' && forced !== 'empty' && (
    customerQuery.isLoading || (Boolean(customerQuery.data) && (subscriptionQuery.isLoading || notificationsQuery.isLoading)) || pickupsQuery.isLoading || manifestsQuery.isLoading || ordersQuery.isLoading || inquiriesQuery.isLoading || plansQuery.isLoading
  ))) return <DashboardSkeleton variant="overview" label={t('adminCustomerDetailLoading')} />;

  const notFound = customerQuery.isError && customerQuery.error instanceof Error && 'code' in customerQuery.error && customerQuery.error.code === 'NOT_FOUND';
  if (forced === 'empty' || notFound) return <DetailNotFound />;

  if (forced === 'error' || customerQuery.isError || subscriptionQuery.isError || notificationsQuery.isError || pickupsQuery.isError || manifestsQuery.isError || ordersQuery.isError || inquiriesQuery.isError || plansQuery.isError) {
    return <div className="grid min-w-0 gap-6"><PageHeader title={t('adminCustomerDetailTitle')} showTitle={false} /><ErrorState title={t('adminCustomerDetailErrorTitle')} description={t('adminCustomerDetailErrorDescription')} retryLabel={t('adminCustomerTryAgain')} onRetry={retry} /></div>;
  }

  const customer = customerQuery.data;
  const pickups = pickupsQuery.data;
  const manifests = manifestsQuery.data;
  const orders = ordersQuery.data;
  const inquiries = inquiriesQuery.data;
  const plans = plansQuery.data;
  const notifications = notificationsQuery.data;
  if (!customer || !pickups || !manifests || !orders || !inquiries || !plans || !notifications) return <DashboardSkeleton variant="overview" label={t('adminCustomerDetailLoading')} />;

  const recentPickups = latestPickups(pickups, customer.id);
  const recentOrders = latestOrders(orders, customer.id);
  const recentInquiries = customerInquiries(inquiries, customer.email);
  const customerPickups = pickups.filter(({ customerId }) => customerId === customer.id);
  const usedKg = subscription && subscription.status !== 'pending' ? usageForPeriod(customerPickups, subscription) : null;
  const overage = usedKg !== null && plan ? estimatedOverage(usedKg, plan) : null;
  const actions = subscriptionActions(subscription);

  const sendInstruction = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!instructionText.trim()) { setInstructionError(t('adminCustomerInstructionsRequired')); return; }
    setInstructionError('');
    try {
      await sendNotification.mutateAsync({ customerId: customer.id, input: { text: instructionText.trim() } });
      setInstructionText('');
      toast.success(t('adminCustomerInstructionsSent'));
    } catch { setInstructionError(t('adminCustomerInstructionsError')); }
  };

  return <div className="grid min-w-0 gap-5 sm:gap-6">
    <nav aria-label={t('adminCustomerBreadcrumbLabel')} className="flex min-w-0 flex-wrap items-center gap-2 text-sm"><Link to="/admin/customers" className="inline-flex min-h-11 items-center gap-2 rounded-md font-semibold text-teal-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500"><FontAwesomeIcon icon={faArrowLeft} aria-hidden="true" />{t('adminCustomerDetailBreadcrumb')}</Link><span aria-hidden="true" className="text-slate-500">/</span><span aria-current="page" className="min-w-0 break-words text-ink-900">{customer.facilityName}</span></nav>
    <PageHeader title={customer.facilityName} subtitle={<span className="flex flex-wrap items-center gap-2"><CustomerStatus subscription={subscription} />{plan && <span>{plan.name}</span>}</span>} actions={<div className="flex flex-wrap items-center gap-2"><Button type="button" leadingIcon={faPlus} onClick={() => setPickupOpen(true)}>{t('adminCustomerCreatePickup')}</Button><Button type="button" variant="outline" onClick={() => setEditOpen(true)}>{t('adminCustomerEditDetails')}</Button></div>} />

    <div className="grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1.15fr)_minmax(19rem,0.85fr)]">
      <div className="grid min-w-0 content-start gap-4">
        <Card className="grid min-w-0 gap-4">
          <CardHeading level={2} title={t('adminCustomerFacilityDetails')} />
          <dl className="grid min-w-0 gap-x-6 gap-y-4 sm:grid-cols-2">
            <div className="min-w-0"><dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t('adminCustomerContactPerson')}</dt><dd className="mt-1 break-words text-sm font-medium text-ink-900">{customer.contactName}</dd></div>
            <div className="min-w-0"><dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t('adminCustomerPhone')}</dt><dd className="mt-1 break-words text-sm font-medium text-ink-900">{customer.phone}</dd></div>
            <div className="min-w-0"><dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t('adminCustomerEmail')}</dt><dd className="mt-1 break-all text-sm font-medium text-ink-900">{customer.email}</dd></div>
            <div className="min-w-0"><dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t('adminCustomerAddress')}</dt><dd className="mt-1 break-words text-sm font-medium text-ink-900">{customer.address || t('adminCustomerNoDate')}</dd></div>
            <div className="min-w-0"><dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t('adminCustomerCity')}</dt><dd className="mt-1 break-words text-sm font-medium text-ink-900">{customer.city || t('adminCustomerNoDate')}</dd></div>
            <div><dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t('adminCustomerJoined')}</dt><dd className="mt-1 text-sm font-medium text-ink-900">{dateInCairo(customer.createdAt)}</dd></div>
            <div><dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t('adminCustomerLastSignIn')}</dt><dd className="mt-1 text-sm font-medium text-ink-900">{timestampInCairo(customer.lastSignInAt)}</dd></div>
          </dl>
        </Card>

        <Card className="grid min-w-0 gap-3"><CardHeading level={2} title={t('adminCustomerRecentPickups')} action={<Link to={`/admin/pickups?q=${encodeURIComponent(customer.facilityName)}`} className="inline-flex min-h-10 items-center gap-2 rounded-md text-sm font-semibold text-teal-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500">{t('adminCustomerSeeAllPickups')}<FontAwesomeIcon icon={faArrowRight} aria-hidden="true" /></Link>} />
          {recentPickups.length ? <ul className="min-w-0">{recentPickups.map((pickup) => {
            const manifest = manifests.find(({ pickupId }) => pickupId === pickup.id);
            return <li key={pickup.id} className="grid gap-2 border-b border-mist-100 py-3 last:border-0 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-center">
            <div className="grid min-w-0 gap-1"><Link className="w-fit font-mono text-sm font-semibold text-teal-700 underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500" to={`/admin/pickups/${encodeURIComponent(pickup.id)}`}>{pickup.number}</Link><span className="text-xs text-slate-500">{formatCustomerDate(`${pickup.scheduledDate}T00:00:00.000Z`)}</span></div>
            <div className="flex flex-wrap items-center gap-2"><StatusBadge kind="pickup" status={pickup.status} />{manifest ? <Link className="font-mono text-xs font-semibold text-teal-700 underline-offset-4 hover:underline" to={`/admin/pickups/manifests/${encodeURIComponent(manifest.manifestNumber)}`}>{manifest.manifestNumber}</Link> : <span className="text-xs text-slate-500">{t('adminCustomerNoDate')}</span>}</div>
            <span className="font-mono text-xs tabular-nums text-ink-900">{pickup.items.every(({ actualKg }) => actualKg !== undefined) ? formatKg(pickup.items.reduce((sum, item) => sum + (item.actualKg ?? 0), 0)) : t('adminCustomerEstimatedWeight').replace('{kg}', formatKg(pickup.items.reduce((sum, item) => sum + item.estimatedKg, 0)))}</span>
          </li>;
          })}</ul> : <p className="text-sm text-slate-500">{t('adminCustomerNoPickups')}</p>}
        </Card>

        <Card className="grid min-w-0 gap-3"><CardHeading level={2} title={t('adminCustomerRecentOrders')} action={<Link to="/admin/shop/orders?status=all" className="inline-flex min-h-10 items-center gap-2 rounded-md text-sm font-semibold text-teal-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500">{t('adminCustomerShopOrders')}<FontAwesomeIcon icon={faArrowRight} aria-hidden="true" /></Link>} />
          {recentOrders.length ? <ul>{recentOrders.map((order) => <OrderSummaryRow key={order.id} order={order} />)}</ul> : <p className="text-sm text-slate-500">{t('adminCustomerNoOrders')}</p>}
        </Card>

        <Card className="grid min-w-0 gap-3"><CardHeading level={2} title={t('adminCustomerInquiries')} action={<Link to="/admin/inquiries" className="inline-flex min-h-10 items-center gap-2 rounded-md text-sm font-semibold text-teal-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500">{t('adminCustomerOpenInquiries')}<FontAwesomeIcon icon={faArrowRight} aria-hidden="true" /></Link>} />
          {recentInquiries.length ? <ul>{recentInquiries.map((inquiry) => {
            const typeKey = inquiryType(inquiry.type);
            return <li key={inquiry.id} className="grid gap-2 border-b border-mist-100 py-3 last:border-0 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"><div className="grid min-w-0 gap-1"><Link to="/admin/inquiries" className="w-fit max-w-full break-words text-sm font-semibold text-teal-700 underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500">{shortInquiry(inquiry)}</Link><span className="text-xs text-slate-500">{timestampInCairo(inquiry.createdAt)}</span></div>{typeKey && <span className="inline-flex min-h-7 w-fit items-center rounded-full border border-mist-100 bg-white-50 px-3 py-1 text-xs text-slate-500">{t(typeKey)}</span>}</li>;
          })}</ul> : <p className="text-sm text-slate-500">{t('adminCustomerNoInquiries')}</p>}
        </Card>
      </div>

      <div className="grid min-w-0 content-start gap-4">
        <Card className="grid min-w-0 gap-4"><div className="flex flex-wrap items-start justify-between gap-3"><CardHeading level={2} title={t('adminCustomerSubscriptionManagement')} /><CustomerStatus subscription={subscription} /></div>
          {!subscription ? <><p className="text-sm leading-6 text-slate-500">{t('adminCustomerNoPlanYet')}</p>{actions.map((action) => <Button key={action} type="button" onClick={() => setDialogAction(action)}>{t(actionLabel(action))}</Button>)}</>
            : <>
              {plan && <div className="grid gap-4 rounded-xl border border-mist-100 bg-white-50 p-4"><div className="flex flex-wrap items-baseline justify-between gap-2"><h3 className="font-display text-lg font-semibold text-ink-900">{plan.name}</h3><span className="font-mono text-sm text-ink-900">{formatMoney(plan.priceMonthly)}</span></div>
                <dl className="grid grid-cols-2 gap-3 text-sm"><div><dt className="text-xs text-slate-500">{t('adminCustomerPeriodStart')}</dt><dd className="mt-1 font-medium text-ink-900">{subscription.currentPeriodStart ? formatCustomerDate(subscription.currentPeriodStart) : t('adminCustomerNoDate')}</dd></div><div><dt className="text-xs text-slate-500">{t('adminCustomerPeriodEnd')}</dt><dd className="mt-1 font-medium text-ink-900">{subscription.currentPeriodEnd ? formatCustomerDate(subscription.currentPeriodEnd) : t('adminCustomerNoDate')}</dd></div><div><dt className="text-xs text-slate-500">{t('adminCustomerIncludedKg')}</dt><dd className="mt-1 font-mono text-ink-900">{formatKg(plan.includedKgPerMonth)}</dd></div><div><dt className="text-xs text-slate-500">{t('adminCustomerPickupsPerWeek')}</dt><dd className="mt-1 font-mono text-ink-900">{plan.pickupsPerWeek}</dd></div></dl>
                <div className="grid gap-2"><p className="text-xs font-medium text-slate-500">{t('adminCustomerPickupDays')}</p><PickupDayDots plan={plan} /></div>
              </div>}
              {subscription.status === 'pending' && subscription.requestedAt && <p className="text-sm text-slate-500">{t('adminCustomerRequestedOn').replace('{date}', timestampInCairo(subscription.requestedAt))}</p>}
              {usedKg !== null && plan && <div className="grid gap-2 border-t border-mist-100 pt-4"><p className="text-sm font-semibold text-ink-900">{t('adminCustomerSubscriptionUsage')}</p><UsageMeter usedKg={usedKg} includedKg={plan.includedKgPerMonth} label={t('adminCustomerUsageLabel')} />{overage !== null && usedKg > plan.includedKgPerMonth && <p className="text-xs text-slate-500">{t('adminCustomerUsageOverBy').replace('{kg}', formatKg(usedKg - plan.includedKgPerMonth)).replace('{amount}', formatMoney(overage)).replace('{rate}', formatMoney(plan.overagePricePerKg))}</p>}</div>}
              <div className="grid gap-2 border-t border-mist-100 pt-4">{actions.map((action) => <Button key={action} type="button" variant={action === 'cancel' ? 'outline' : 'primary'} onClick={() => setDialogAction(action)}>{t(actionLabel(action))}</Button>)}</div>
            </>}
        </Card>
        <CustomerInstructions notifications={notifications} value={instructionText} error={instructionError} pending={sendNotification.isPending} onChange={(value) => { setInstructionText(value); setInstructionError(''); }} onSubmit={(event) => void sendInstruction(event)} />
      </div>
    </div>

    {pickupOpen && <CreatePickupDrawer initialCustomerId={customer.id} lockCustomer onOpenChange={(open) => setPickupOpen(open)} onCreated={(pickup) => { setPickupOpen(false); navigate(`/admin/pickups/${encodeURIComponent(pickup.id)}`); }} />}
    {editOpen && <EditCustomerDrawer key={customer.id} customer={customer} onOpenChange={setEditOpen} onSaved={() => setEditOpen(false)} />}
    {dialogAction && <CustomerSubscriptionDialogs key={`${customer.id}-${dialogAction}-${subscription?.updatedAt ?? 'none'}`} action={dialogAction} customer={customer} subscription={subscription ?? null} plans={plans} onClose={() => setDialogAction(null)} onSuccess={() => setDialogAction(null)} />}
  </div>;
}
