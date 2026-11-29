import { useState, type ReactNode } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faArrowRight, faBoxOpen, faCalendarCheck, faCartShopping, faCircleCheck, faCircleXmark, faClock, faEnvelopeOpenText, faRotateRight, faTriangleExclamation } from '@fortawesome/free-solid-svg-icons';
import { Link, useLocation } from 'react-router-dom';
import type { AdminOverview } from '@medwaste/shared';
import type { TranslationKey } from '../../../lib/i18n';
import { formatRelative, pickupCountLabel } from '@medwaste/shared';
import { Card, ErrorState, PageHeader, StatusBadge } from '../../../components/dashboard';
import { Skeleton } from '../../../components/ui/Skeleton';
import { Button } from '../../../components/ui/Button';
import { EmptyState } from '../../../components/ui/EmptyState';
import { usePlans } from '../../../hooks/useCustomerData';
import { useAdminOverview } from '../../../hooks/useAdminPickups';
import { t } from '../../../lib/i18n';
import { formatCustomerDate, formatKg } from '../../../lib/customer/format';
import { formatMoney } from '../../../lib/format';
import { CreatePickupDrawer } from './CreatePickupDrawer';
import { PickupActionDialog } from './PickupActionDialog';
import { CustomerSubscriptionDialogs } from './CustomerSubscriptionDialogs';

const pageDate = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const shortWeekDate = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
const accessibleWeekDate = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const clockTime = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Africa/Cairo' });

function forcedState(search: string): 'loading' | 'error' | null {
  if (import.meta.env.VITE_USE_MOCK !== 'true') return null;
  const value = new URLSearchParams(search).get('state');
  return value === 'loading' || value === 'error' ? value : null;
}

function forceScenario(search: string): 'busy' | 'quiet' {
  return import.meta.env.VITE_USE_MOCK === 'true' && new URLSearchParams(search).get('scenario') === 'quiet' ? 'quiet' : 'busy';
}

function dateForCalendar(date: string): Date {
  return new Date(`${date}T00:00:00.000Z`);
}

function OverviewLoading() {
  return <section role="status" aria-label={t('adminOverviewLoading')} aria-busy="true" className="grid min-w-0 gap-5 sm:gap-6">
    <div className="grid gap-3"><Skeleton shape="text" className="h-9 w-44" /><Skeleton shape="text" className="w-72 max-w-full" /></div>
    <div className="grid min-w-0 grid-cols-2 gap-3 md:grid-cols-4">{Array.from({ length: 4 }, (_, index) => <Skeleton key={index} className="h-32 min-w-0" />)}</div>
    <Skeleton className="h-44 w-full" />
    <div className="grid min-w-0 gap-4 lg:grid-cols-2">{Array.from({ length: 4 }, (_, index) => <Skeleton key={index} className="h-64 min-w-0" />)}</div>
    <Skeleton className="h-72 w-full" />
  </section>;
}

function OverviewStat({ label, value, detail, href, attention, ariaLabel }: {
  label: string; value: number; detail: string; href: string; attention?: number; ariaLabel: string;
}) {
  return <Link to={href} aria-label={ariaLabel} className="block min-w-0 rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500 focus-visible:ring-offset-2">
    <Card className="grid min-h-32 min-w-0 content-start gap-3 p-4 transition-colors hover:border-teal-500 sm:p-5 motion-reduce:transition-none">
      <div className="grid min-w-0 gap-1">
        <h2 className="font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-slate-500">{label}</h2>
        <p className="font-display text-3xl font-semibold leading-none tabular-nums text-ink-900">{value.toLocaleString('en-EG')}</p>
      </div>
      <div className="grid min-w-0 gap-0.5">
        <p className="flex min-w-0 items-center gap-2 text-xs leading-5 text-slate-500">
          {attention !== undefined && attention > 0 && <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-signal-500" />}
          <span className="min-w-0">{detail}</span>
        </p>
        {attention !== undefined && attention > 0 && <span className="pl-4 text-[10px] font-medium text-ink-900">{t('adminOverviewActionNeeded').replace('{count}', String(attention))}</span>}
      </div>
    </Card>
  </Link>;
}

function QueueHeading({ title, href }: { title: string; href: string }) {
  return <div className="flex min-w-0 items-center justify-between gap-2 border-b border-mist-100 px-4 py-3 sm:px-5">
    <h2 className="min-w-0 truncate font-display text-lg font-semibold text-ink-900">{title}</h2>
    <Link to={href} className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-lg px-2 text-sm font-semibold text-teal-700 hover:bg-mist-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500">{t('adminOverviewSeeAll')}<FontAwesomeIcon icon={faArrowRight} aria-hidden="true" className="text-xs" /></Link>
  </div>;
}

function QueueEmpty({ title, description }: { title: string; description: string }) {
  return <EmptyState title={title} description={description} />;
}

function ActivityMessage({ event }: { event: AdminOverview['recentActivity'][number] }) {
  const facility = event.facilityName
    ? event.customerId
      ? <Link to={`/admin/customers/${encodeURIComponent(event.customerId)}`} className="font-semibold text-ink-900 underline decoration-mist-100 underline-offset-2 hover:text-teal-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500">{event.facilityName}</Link>
      : <strong className="font-semibold text-ink-900">{event.facilityName}</strong>
    : t('adminPickupNoCustomer');
  const pickup = event.pickupId && event.pickupNumber
    ? <Link to={`/admin/pickups/${encodeURIComponent(event.pickupId)}`} className="font-mono text-xs font-semibold text-ink-900 underline decoration-mist-100 underline-offset-2 hover:text-teal-700">{event.pickupNumber}</Link>
    : t('adminOverviewActivityPickupLabel');
  const order = event.orderId && event.orderNumber
    ? <Link to={`/admin/shop/orders/${encodeURIComponent(event.orderId)}`} className="font-mono text-xs font-semibold text-ink-900 underline decoration-mist-100 underline-offset-2 hover:text-teal-700">{event.orderNumber}</Link>
    : '';
  const manifest = event.manifestNumber
    ? <Link to={`/admin/pickups/manifests/${encodeURIComponent(event.manifestNumber)}`} className="font-mono text-xs font-semibold text-ink-900 underline decoration-mist-100 underline-offset-2 hover:text-teal-700">{event.manifestNumber}</Link>
    : '';
  const inquiry = event.type === 'inquiry_handled' && event.id.startsWith('inquiry-handled:')
    ? <Link to={`/admin/inquiries?id=${encodeURIComponent(event.id.slice('inquiry-handled:'.length))}`} className="font-semibold text-ink-900 underline decoration-mist-100 underline-offset-2 hover:text-teal-700">{t('adminOverviewActivityInquiryLabel')}</Link>
    : t('adminOverviewActivityInquiryLabel');
  const typeLabel = event.inquiryType ? t(({
    contact: 'adminOverviewInquiryTypeContact', plan_change: 'adminOverviewInquiryTypePlanChange', renewal: 'adminOverviewInquiryTypeRenewal',
  } as const)[event.inquiryType]) : '';
  const date = event.date ? formatCustomerDate(event.date) : '';
  const values: Record<string, ReactNode> = {
    facility, pickup, order, manifest, inquiry, kg: event.actualKg === undefined ? '' : formatKg(event.actualKg),
    date, package: event.packageName ?? '', type: typeLabel,
  };
  const templates: Record<AdminOverview['recentActivity'][number]['type'], TranslationKey> = {
    pickup_confirmed: 'adminOverviewActivityPickupConfirmed', pickup_collected: event.manifestNumber ? 'adminOverviewActivityPickupCollected' : 'adminOverviewActivityPickupCollectedNoManifest',
    pickup_missed: 'adminOverviewActivityPickupMissed', pickup_cancelled: 'adminOverviewActivityPickupCancelled', pickup_rescheduled: 'adminOverviewActivityPickupRescheduled',
    order_confirmed: 'adminOverviewActivityOrderConfirmed', order_delivered: 'adminOverviewActivityOrderDelivered', order_cancelled: 'adminOverviewActivityOrderCancelled',
    subscription_activated: 'adminOverviewActivitySubscriptionActivated', subscription_extended: 'adminOverviewActivitySubscriptionExtended',
    subscription_package_changed: 'adminOverviewActivitySubscriptionPackageChanged', subscription_cancelled: 'adminOverviewActivitySubscriptionCancelled',
    subscription_expired: 'adminOverviewActivitySubscriptionExpired', subscription_reactivated: 'adminOverviewActivitySubscriptionReactivated',
    inquiry_handled: event.inquiryType ? 'adminOverviewActivityInquiryHandled' : 'adminOverviewActivityInquiryHandledGeneric',
  };
  const template = t(templates[event.type]).replace('{number}', '{order}');
  const parts = template.split(/(\{[a-z]+\})/g);
  return <>{parts.map((part, index) => {
    const key = part.slice(1, -1);
    if (!part.startsWith('{')) return <span key={index}>{part}</span>;
    if (key === 'order') return <span key={index}>{order}</span>;
    if (key === 'manifest') return <span key={index}>{manifest}</span>;
    if (key === 'inquiry') return <span key={index}>{inquiry}</span>;
    return <span key={index}>{values[key] ?? part}</span>;
  })}</>;
}

export function OverviewPage() {
  const location = useLocation();
  const forced = forcedState(location.search);
  const scenario = forceScenario(location.search);
  const overview = useAdminOverview(scenario);
  const plans = usePlans();
  const [createOpen, setCreateOpen] = useState(false);
  const [confirming, setConfirming] = useState<AdminOverview['queues']['requestedPickups']['rows'][number] | null>(null);
  const [activating, setActivating] = useState<AdminOverview['queues']['pendingSubscriptions']['rows'][number] | null>(null);
  const model = overview.data;
  if (forced === 'loading' || (forced !== 'error' && overview.isLoading)) return <OverviewLoading />;
  if (forced === 'error' || overview.isError || !model) return <div className="grid min-w-0 gap-5"><PageHeader title={t('adminOverview')} subtitle={t('adminOverviewLoadErrorDescription')} showTitle={false} /><ErrorState title={t('adminOverviewLoadErrorTitle')} description={t('adminOverviewLoadErrorDescription')} retryLabel={t('adminOverviewTryAgain')} onRetry={() => { void overview.refetch(); }} /></div>;

  const dateLabel = pageDate.format(dateForCalendar(model.date));
  const subtitle = t(model.quietDay ? 'adminOverviewQuietSubtitle' : 'adminOverviewSubtitle').replace('{date}', dateLabel);
  const pendingDescription = model.counts.pendingActivation
    ? t('adminOverviewPendingActivation').replace('{count}', String(model.counts.pendingActivation))
    : t('adminOverviewPendingActivation').replace('{count}', '0');
  const retry = () => { void overview.refetch(); };

  return <div className="mx-auto grid w-full max-w-[1440px] min-w-0 gap-5 sm:gap-6">
    <PageHeader title={t('adminOverview')} subtitle={subtitle} showTitle={false} actions={<div className="flex min-w-0 flex-wrap items-center gap-2">
      <p aria-live="polite" className="mr-1 font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-slate-500">{t('adminOverviewUpdated').replace('{time}', clockTime.format(new Date(model.updatedAt)))}</p>
      <Button type="button" variant="outline" leadingIcon={faRotateRight} loading={overview.isFetching} aria-label={t('adminOverviewRefreshAria')} onClick={retry}>{t('adminOverviewRefresh')}</Button>
      <Button type="button" leadingIcon={faCalendarCheck} onClick={() => setCreateOpen(true)}>{t('adminOverviewCreatePickup')}</Button>
    </div>} />

    <section aria-label={t('adminOverviewSummaryLabel')} className="grid min-w-0 grid-cols-2 gap-3 md:grid-cols-4">
      <OverviewStat label={t('adminOverviewPickupsToday')} value={model.counts.pickupsToday} detail={t('adminOverviewCollectedLeft').replace('{collected}', String(model.counts.collectedToday)).replace('{left}', String(model.counts.leftToday))} href="/admin/pickups?tab=all&date=today" ariaLabel={`${t('adminOverviewPickupsToday')}: ${model.counts.pickupsToday}`} />
      <OverviewStat label={t('adminOverviewAwaitingConfirmation')} value={model.counts.awaitingConfirmation} detail={model.counts.awaitingConfirmation ? t('adminOverviewRequestedByClinics') : t('adminOverviewAllRequestsConfirmed')} attention={model.counts.awaitingConfirmation} href="/admin/pickups?tab=requested" ariaLabel={`${t('adminOverviewAwaitingConfirmation')}: ${model.counts.awaitingConfirmation}${model.counts.awaitingConfirmation ? `, ${t('adminOverviewActionNeeded').replace('{count}', String(model.counts.awaitingConfirmation))}` : ''}`} />
      <OverviewStat label={t('adminOverviewActiveSubscriptions')} value={model.counts.activeSubscriptions} detail={pendingDescription} attention={model.counts.pendingActivation} href="/admin/customers?status=active" ariaLabel={`${t('adminOverviewActiveSubscriptions')}: ${model.counts.activeSubscriptions}, ${pendingDescription}`} />
      <OverviewStat label={t('adminOverviewLowStock')} value={model.counts.lowStock} detail={model.counts.lowStock ? t('adminOverviewThreshold').replace('{count}', String(model.settings.lowStockThreshold)) : t('adminOverviewAllSuppliesStocked')} attention={model.counts.lowStock} href="/admin/shop?filter=low-stock" ariaLabel={`${t('adminOverviewLowStock')}: ${model.counts.lowStock}, ${model.counts.lowStock ? t('adminOverviewActionNeeded').replace('{count}', String(model.counts.lowStock)) : t('adminOverviewNoActionNeeded')}`} />
    </section>

    <Card className="grid min-w-0 gap-4 p-4 sm:p-5">
      <div className="flex min-w-0 items-center justify-between gap-3">
        <h2 className="font-display text-xl font-semibold text-ink-900">{t('adminOverviewThisWeek')}</h2>
        <Link to="/admin/pickups?tab=scheduled&date=week" className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-lg px-2 text-sm font-semibold text-teal-700 hover:bg-mist-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500">{t('adminOverviewViewSchedule')}<FontAwesomeIcon icon={faArrowRight} aria-hidden="true" className="text-xs" /></Link>
      </div>
      <div className="min-w-0 overflow-x-auto overscroll-x-contain pb-1" data-testid="overview-week-scroll">
        <div className="grid min-w-[700px] grid-cols-7 gap-2">
          {model.weekDays.map((day) => {
            const dayDate = dateForCalendar(day.date);
            const fullLabel = t('adminOverviewWeekdayLabel').replace('{weekday}', new Intl.DateTimeFormat('en-GB', { weekday: 'long', timeZone: 'UTC' }).format(dayDate)).replace('{date}', accessibleWeekDate.format(dayDate)).replace('{today}', day.isToday ? `, ${t('adminOverviewToday').toLowerCase()}` : '').replace('{count}', pickupCountLabel(day.count));
            return <Link key={day.date} to={`/admin/pickups?tab=all&on=${day.date}`} aria-label={fullLabel} className={`grid min-h-28 content-between gap-2 rounded-xl border p-3 text-left transition-colors hover:border-teal-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500 motion-reduce:transition-none ${day.isToday ? 'border-teal-700 bg-mist-100/60 ring-2 ring-teal-700' : 'border-mist-100 bg-white-50/50'}`}>
              <span className="flex items-center justify-between gap-1 text-xs font-semibold text-slate-500"><span>{new Intl.DateTimeFormat('en-GB', { weekday: 'short', timeZone: 'UTC' }).format(dayDate)}</span>{day.isToday && <span className="text-[10px] text-ink-900">{t('adminOverviewToday')}</span>}</span>
              <span className="font-mono text-sm font-semibold tabular-nums text-ink-900">{new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(dayDate)}</span>
              <span className="inline-flex min-h-7 w-fit items-center rounded-full border border-mist-100 bg-white px-2 font-mono text-[10px] tabular-nums text-slate-500">{pickupCountLabel(day.count)}</span>
            </Link>;
          })}
        </div>
      </div>
    </Card>

    <section aria-label={t('adminOverviewQueuesLabel')} className="grid min-w-0 gap-4 lg:grid-cols-2">
      <Card className="min-w-0 overflow-hidden p-0"><QueueHeading title={t('adminOverviewRequestedTitle')} href="/admin/pickups?tab=requested" />
        {model.queues.requestedPickups.rows.length ? <ul className="divide-y divide-mist-100">{model.queues.requestedPickups.rows.map((row) => <li key={row.pickupId} className="flex min-w-0 flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-5">
          <div className="grid min-w-0 flex-1 gap-1">
            <Link to={`/admin/pickups/${encodeURIComponent(row.pickupId)}`} className="inline-flex min-h-11 w-fit max-w-full items-center truncate rounded-md text-sm font-semibold text-ink-900 hover:text-teal-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500">{row.facilityName}</Link>
            <p className="text-xs leading-5 text-slate-500">{t('adminOverviewPickupRowDate').replace('{date}', shortWeekDate.format(dateForCalendar(row.date))).replace('{kg}', formatKg(row.estimatedKg).replace(' kg', ''))}</p>
            <p className="font-mono text-[10px] text-slate-500">{row.number}</p>
          </div>
          <Button type="button" variant="outline" size="sm" aria-label={t('adminOverviewConfirmFor').replace('{facility}', row.facilityName)} onClick={() => setConfirming(row)}>{t('adminOverviewConfirm')}</Button>
        </li>)}</ul> : <QueueEmpty title={t('adminOverviewNothingWaiting')} description={t('adminOverviewNothingWaitingDescription')} />}
      </Card>

      <Card className="min-w-0 overflow-hidden p-0"><QueueHeading title={t('adminOverviewPendingTitle')} href="/admin/customers?pill=pending" />
        {model.queues.pendingSubscriptions.rows.length ? <ul className="divide-y divide-mist-100">{model.queues.pendingSubscriptions.rows.map((row) => <li key={row.subscriptionId} className="flex min-w-0 flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-5">
          <div className="grid min-w-0 flex-1 gap-1">
            <Link to={`/admin/customers/${encodeURIComponent(row.customerId)}`} className="inline-flex min-h-11 w-fit max-w-full items-center truncate rounded-md text-sm font-semibold text-ink-900 hover:text-teal-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500">{row.facilityName}</Link>
            <p className="text-xs text-slate-500">{row.packageName} · {t('adminOverviewRequestedOn').replace('{date}', formatCustomerDate(row.requestedAt))}</p>
          </div>
          <Button type="button" variant="outline" size="sm" aria-label={t('adminOverviewActivateFor').replace('{facility}', row.facilityName)} disabled={!plans.data?.length} onClick={() => setActivating(row)}>{t('adminOverviewActivate')}</Button>
        </li>)}</ul> : <QueueEmpty title={t('adminOverviewNoPendingSubscriptions')} description={t('adminOverviewNoPendingSubscriptionsDescription')} />}
      </Card>

      <Card className="min-w-0 overflow-hidden p-0"><QueueHeading title={t('adminOverviewInquiriesTitle')} href="/admin/inquiries" />
        {model.queues.newInquiries.rows.length ? <ul className="divide-y divide-mist-100">{model.queues.newInquiries.rows.map((row) => <li key={row.inquiryId} className="flex min-w-0 flex-wrap items-start justify-between gap-2 px-4 py-3 sm:px-5">
          <div className="grid min-w-0 flex-1 gap-1">
            <div className="flex min-w-0 flex-wrap items-center gap-2"><span className="truncate text-sm font-semibold text-ink-900">{row.senderName}</span>{row.type && <span className="rounded-full border border-mist-100 bg-white-50 px-2 py-1 text-[10px] font-medium text-slate-500">{t(({ contact: 'adminOverviewInquiryTypeContact', plan_change: 'adminOverviewInquiryTypePlanChange', renewal: 'adminOverviewInquiryTypeRenewal' } as const)[row.type])}</span>}</div>
            {row.facilityName && <p className="truncate text-xs text-slate-500">{row.facilityName}</p>}
            <p className="line-clamp-2 text-xs leading-5 text-ink-900">{row.message}</p>
            <p className="font-mono text-[10px] text-slate-500">{formatRelative(row.createdAt, new Date(model.updatedAt))}</p>
          </div>
          <Button type="button" variant="outline" size="sm" aria-label={t('adminOverviewOpenFor').replace('{sender}', row.senderName)} to={`/admin/inquiries?id=${encodeURIComponent(row.inquiryId)}`}>{t('adminOverviewOpen')}</Button>
        </li>)}</ul> : <QueueEmpty title={t('adminOverviewNoUnreadInquiries')} description={t('adminOverviewNoUnreadInquiriesDescription')} />}
      </Card>

      <Card className="min-w-0 overflow-hidden p-0"><QueueHeading title={t('adminOverviewOrdersTitle')} href="/admin/shop/orders" />
        {model.queues.openOrders.rows.length ? <ul className="divide-y divide-mist-100">{model.queues.openOrders.rows.map((row) => <li key={row.orderId} className="flex min-w-0 flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-5">
          <div className="grid min-w-0 flex-1 gap-1">
            <Link to={`/admin/shop/orders/${encodeURIComponent(row.orderId)}`} className="inline-flex min-h-11 w-fit items-center rounded-md font-mono text-xs font-semibold text-ink-900 hover:text-teal-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500">{row.number}</Link>
            <p className="truncate text-xs text-slate-500">{row.facilityName}</p>
            <div className="flex min-w-0 flex-wrap items-center gap-2"><StatusBadge kind="order" status="placed" /><span className="font-mono text-xs tabular-nums text-ink-900">{formatMoney(row.totalPiasters / 100)}</span></div>
          </div>
          <Button type="button" variant="outline" size="sm" aria-label={t('adminOverviewReviewFor').replace('{number}', row.number)} to={`/admin/shop/orders/${encodeURIComponent(row.orderId)}`}>{t('adminOverviewReview')}</Button>
        </li>)}</ul> : <QueueEmpty title={t('adminOverviewNoOpenOrders')} description={t('adminOverviewNoOpenOrdersDescription')} />}
      </Card>
    </section>

    <Card className="min-w-0 overflow-hidden p-0">
      <div className="border-b border-mist-100 px-4 py-3 sm:px-5"><h2 className="font-display text-xl font-semibold text-ink-900">{t('adminOverviewRecentActivity')}</h2></div>
      {model.recentActivity.length ? <ul className="divide-y divide-mist-100">{model.recentActivity.map((event) => <li key={event.id} className="flex min-w-0 items-start gap-3 px-4 py-3 sm:px-5">
        <span aria-hidden="true" className="mt-1 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-mist-100 text-teal-700">
          <FontAwesomeIcon icon={event.type.includes('cancelled') || event.type.includes('missed') ? faCircleXmark : event.type.includes('inquiry') ? faEnvelopeOpenText : event.type.includes('order') ? faCartShopping : event.type.includes('subscription') ? faBoxOpen : event.type.includes('confirmed') ? faCalendarCheck : event.type.includes('collected') ? faCircleCheck : event.type.includes('rescheduled') ? faClock : faTriangleExclamation} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="break-words text-sm leading-6 text-ink-900"><ActivityMessage event={event} /></p>
          <p className="mt-1 font-mono text-[10px] text-slate-500">{event.actorName} · {formatRelative(event.createdAt, new Date(model.updatedAt))}</p>
        </div>
      </li>)}</ul> : <EmptyState title={t('adminOverviewNoActivity')} description={t('adminOverviewNoActivityDescription')} />}
    </Card>

    {createOpen && <CreatePickupDrawer onOpenChange={setCreateOpen} onCreated={() => setCreateOpen(false)} />}
    {confirming && <PickupActionDialog key={confirming.pickupId} pickup={confirming.pickup} action="schedule" facilityName={confirming.facilityName} packageInfo={plans.data?.find((plan) => plan.code === confirming.packageId)} onOpenChange={(open) => { if (!open) setConfirming(null); }} onSuccess={() => setConfirming(null)} />}
    {activating && <CustomerSubscriptionDialogs key={activating.subscriptionId} action="activate" customer={activating.customer} subscription={activating.subscription} plans={plans.data ?? []} onClose={() => setActivating(null)} onSuccess={() => setActivating(null)} />}
  </div>;
}
