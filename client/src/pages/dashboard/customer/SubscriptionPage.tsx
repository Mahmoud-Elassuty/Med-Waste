import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { RENEWAL_WINDOW_DAYS, type PackageDTO, type Subscription } from '@medwaste/shared';
import { faArrowRight, faRotate } from '@fortawesome/free-solid-svg-icons';
import { Button } from '../../../components/ui/Button';
import { EmptyState } from '../../../components/ui/EmptyState';
import { Modal } from '../../../components/ui/Modal';
import { useToast } from '../../../components/ui/Toast';
import { Card, CardHeading, DashboardSkeleton, ErrorState, PickupDayDots, StatusBadge } from '../../../components/dashboard';
import { useChooseSubscription, usePlans, useProfile, useSubscription, useCreateInquiry, useCustomerSettings } from '../../../hooks/useCustomerData';
import { formatCustomerDate, formatKg } from '../../../lib/customer/format';
import { formatMoney } from '../../../lib/format';
import { t } from '../../../lib/i18n';
import { useAuth } from '../../../lib/auth/AuthProvider';
import { packageToDto, renewalDaysRemaining } from '../../../lib/customer/logic';

type RequestIntent = 'choose' | 'change' | 'renewal' | 'current';
interface RequestDialog { plan: PackageDTO; intent: RequestIntent; }
const validStatuses = ['none', 'pending', 'active', 'expired', 'cancelled'] as const;
type ForcedStatus = (typeof validStatuses)[number];

function forceStatus(subscription: Subscription | null | undefined, forced: string | null, customerId?: string, defaultPlanCode?: string): Subscription | null {
  if (!forced || !(validStatuses as readonly string[]).includes(forced)) return subscription ?? null;
  const status = forced as ForcedStatus;
  if (status === 'none') return null;
  const now = new Date();
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1)).toISOString();
  const previousStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1)).toISOString();
  const current = subscription ?? {
    id: `dev-subscription-${customerId ?? 'customer'}`, customerId: customerId ?? 'dev-customer', packageId: defaultPlanCode ?? 'dev-plan',
    status: 'pending' as const, currentPeriodStart: null, currentPeriodEnd: null, createdAt: now.toISOString(), updatedAt: now.toISOString(),
  };
  return {
    ...current,
    status,
    currentPeriodStart: status === 'pending' ? null : status === 'active' ? start : previousStart,
    currentPeriodEnd: status === 'pending' ? null : status === 'active' ? end : start,
  };
}

function subscriptionDescription(status: Subscription['status'] | null): string {
  switch (status) {
    case 'pending': return t('customerActivationReview');
    case 'expired': return t('customerExpiredPlanDescription');
    case 'cancelled': return t('customerCancelledPlanDescription');
    case 'active': return t('customerActivePlanDescription');
    default: return t('customerNoPlanDescription');
  }
}

function planPrice(plan: PackageDTO) {
  return <p className="font-display text-2xl font-semibold tabular-nums text-ink-900">{formatMoney(plan.priceMonthly)} <span className="font-sans text-sm font-medium text-slate-500">/ {t('customerMonth')}</span></p>;
}

function PlanFacts({ plan }: { plan: PackageDTO }) {
  return <>
    <dl className="grid gap-3 border-t border-mist-100 pt-4 text-sm sm:grid-cols-2">
      <div><dt className="text-xs text-slate-500">{t('customerIncludedWeight')}</dt><dd className="mt-1 font-semibold text-ink-900">{formatKg(plan.includedKgPerMonth)}</dd></div>
      <div><dt className="text-xs text-slate-500">{t('customerPickupsPerWeek')}</dt><dd className="mt-1 font-semibold text-ink-900">{t('customerPlanPickupCount').replace('{count}', String(plan.pickupsPerWeek))}</dd></div>
      <div><dt className="text-xs text-slate-500">{t('customerOverageRate')}</dt><dd className="mt-1 font-semibold text-ink-900">{formatMoney(plan.overagePricePerKg)} / {t('customerPerKg')}</dd></div>
    </dl>
    <div className="grid gap-2 border-t border-mist-100 pt-4"><p className="font-mono text-[9px] font-medium uppercase tracking-wider text-slate-500">{t('customerPickupDays')}</p><PickupDayDots plan={plan} /></div>
  </>;
}

function CurrentPlanCard({ subscription, plan, onRenewal }: { subscription: Subscription; plan?: PackageDTO; onRenewal?: () => void }) {
  return <Card className="grid gap-5">
    <CardHeading level={2} eyebrow={t('customerCurrentSubscription')} title={plan?.name ?? subscription.packageId} action={<StatusBadge kind="subscription" status={subscription.status} />} />
    {plan ? <>{planPrice(plan)}<PlanFacts plan={plan} /></> : <p className="text-sm leading-6 text-slate-500">{t('customerPlanDetailsUnavailable')}</p>}
    {subscription.currentPeriodStart && subscription.currentPeriodEnd && <div className="grid gap-1 border-t border-mist-100 pt-4 text-sm">
      <span className="text-xs text-slate-500">{t('customerSubscriptionPeriod')}</span>
      <span className="font-semibold text-ink-900">{formatCustomerDate(subscription.currentPeriodStart)} – {formatCustomerDate(subscription.currentPeriodEnd)}</span>
    </div>}
    {onRenewal && <Button type="button" variant="outline" size="md" leadingIcon={faRotate} onClick={onRenewal}>{t('customerRequestRenewal')}</Button>}
  </Card>;
}

function StatusCard({ subscription, plan }: { subscription: Subscription | null; plan?: PackageDTO }) {
  return <Card className="grid gap-4" data-testid="subscription-state-card">
    <CardHeading level={2} eyebrow={subscription?.status === 'pending' ? t('customerPlanRequest') : t('customerCurrentSubscription')} title={plan?.name ?? t('customerNoActivePlan')} action={subscription && <StatusBadge kind="subscription" status={subscription.status} />} />
    {subscription?.status === 'pending' && <p className="text-xs font-medium text-slate-500">{t('customerRequestedOn').replace('{date}', formatCustomerDate(subscription.createdAt))}</p>}
    <p className="max-w-3xl text-sm leading-6 text-slate-500">{subscriptionDescription(subscription?.status ?? null)}</p>
    {plan && <div className="grid gap-3 border-t border-mist-100 pt-4 sm:grid-cols-2">
      <div><p className="text-xs text-slate-500">{t('customerMonthlyPrice')}</p><p className="mt-1 font-semibold text-ink-900">{formatMoney(plan.priceMonthly)} / {t('customerMonth')}</p></div>
      <div><p className="text-xs text-slate-500">{t('customerIncludedWeight')}</p><p className="mt-1 font-semibold text-ink-900">{formatKg(plan.includedKgPerMonth)}</p></div>
    </div>}
    {subscription?.status === 'pending' && <p className="text-sm font-medium text-teal-700">{t('customerWaitingForActivation')}</p>}
  </Card>;
}

function TierCard({ plan, selected, current, pending, highlighted, onRequest, buttonBusy, setCardRef }: {
  plan: PackageDTO; selected: boolean; current: boolean; pending: boolean; highlighted: boolean;
  onRequest: () => void; buttonBusy: boolean; setCardRef: (code: string, node: HTMLElement | null) => void;
}) {
  const actionLabel = current ? t('customerCurrentPlan') : pending ? t('customerChangeRequestedPlan') : t('customerRequestPlan').replace('{plan}', plan.name);
  return <article ref={(node) => setCardRef(plan.code, node)} data-plan-card={plan.code} data-plan-highlighted={highlighted ? 'true' : undefined} className={`min-w-0 rounded-2xl border bg-white p-5 shadow-sm transition-colors motion-reduce:transition-none sm:p-6 ${highlighted ? 'border-teal-700 ring-2 ring-teal-700/20' : selected ? 'border-teal-700' : 'border-mist-100'}`}>
    <div className="grid h-full content-start gap-4">
      <CardHeading eyebrow={current ? t('customerCurrentPlan') : pending ? t('customerAvailablePlan') : t('customerPlan')} title={plan.name} action={current ? <StatusBadge kind="subscription" status="active" /> : undefined} />
      {planPrice(plan)}
      <PlanFacts plan={plan} />
      <Button type="button" variant={current ? 'outline' : 'primary'} size="md" disabled={current || pending || buttonBusy} loading={!current && !pending && buttonBusy} trailingIcon={current ? undefined : faArrowRight} onClick={onRequest}>
        {actionLabel}
      </Button>
    </div>
  </article>;
}

export function SubscriptionPage() {
  const [searchParams] = useSearchParams();
  const profileQuery = useProfile();
  const subscriptionQuery = useSubscription();
  const customerSettingsQuery = useCustomerSettings();
  const plansQuery = usePlans();
  const chooseSubscription = useChooseSubscription();
  const createInquiry = useCreateInquiry();
  const { user } = useAuth();
  const toast = useToast();
  const [dialog, setDialog] = useState<RequestDialog | null>(null);
  const [highlightedPlan, setHighlightedPlan] = useState<string | null>(null);
  const planCardRefs = useRef(new Map<string, HTMLElement>());
  const handoffOpened = useRef<string | null>(null);
  const stateOverride = import.meta.env.DEV ? searchParams.get('state') : null;
  const subscriptionOverride = import.meta.env.DEV ? searchParams.get('sub') : null;
  const planParam = searchParams.get('plan');
  const plans = stateOverride === 'empty' ? [] : plansQuery.data ?? [];
  const profile = profileQuery.data;
  const subscription = forceStatus(subscriptionQuery.data, stateOverride === 'empty' ? 'none' : subscriptionOverride, profile?.id, plans[0]?.code);
  const currentPlan = plans.find(({ code }) => code === subscription?.packageId) ?? (subscription?.currentPackage ? packageToDto(subscription.currentPackage) : undefined);
  const busy = chooseSubscription.isPending || createInquiry.isPending;
  const loading = profileQuery.isLoading || subscriptionQuery.isLoading || plansQuery.isLoading || customerSettingsQuery.isLoading;
  const hasError = profileQuery.isError || subscriptionQuery.isError || plansQuery.isError || customerSettingsQuery.isError;
  const handoffPlan = useMemo(() => plans.find(({ code }) => code === planParam), [plans, planParam]);

  useEffect(() => {
    if (loading || hasError || !handoffPlan || !planParam || handoffOpened.current === planParam) return;
    handoffOpened.current = planParam;
    setHighlightedPlan(handoffPlan.code);
    const intent: RequestIntent = subscription?.status === 'active'
      ? subscription.packageId === handoffPlan.code ? 'current' : 'change'
      : 'choose';
    setDialog({ plan: handoffPlan, intent });
    const card = planCardRefs.current.get(handoffPlan.code);
    if (card) {
      const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      card.scrollIntoView?.({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' });
    }
  }, [handoffPlan, hasError, loading, planParam, subscription?.packageId, subscription?.status]);

  const renewalWindowDays = customerSettingsQuery.data?.renewalWindowDays ?? RENEWAL_WINDOW_DAYS;
  const canRenew = renewalDaysRemaining(subscription, new Date(), renewalWindowDays) !== null;
  const openPlanRequest = (plan: PackageDTO) => {
    const intent: RequestIntent = subscription?.status === 'active'
      ? subscription.packageId === plan.code ? 'current' : 'change'
      : 'choose';
    setDialog({ plan, intent });
  };
  const retry = () => { void Promise.all([profileQuery.refetch(), subscriptionQuery.refetch(), plansQuery.refetch(), customerSettingsQuery.refetch()]); };

  const submitRequest = async () => {
    if (!dialog || dialog.intent === 'current') return;
    try {
      if (dialog.intent === 'choose') {
        await chooseSubscription.mutateAsync({ packageId: dialog.plan.code });
        toast.success(t('customerPlanRequestSent'));
      } else {
        const contact = profile ?? (user ? { contactName: user.name, email: user.email, facilityName: '' } : null);
        if (!contact?.email || !contact.contactName) throw new Error('Customer contact details are unavailable.');
        const subject = dialog.intent === 'renewal'
          ? t('customerRenewalInquirySubject').replace('{plan}', dialog.plan.name)
          : t('customerPlanInquirySubject').replace('{plan}', dialog.plan.name);
        const message = dialog.intent === 'renewal'
          ? `${subject}\n\n${t('customerRenewalInquiryMessage')}`
          : `${subject}\n\n${t('customerPlanInquiryMessage').replace('{plan}', dialog.plan.name)}`;
        await createInquiry.mutateAsync({ name: contact.contactName, email: contact.email, ...(contact.facilityName ? { facility: contact.facilityName } : {}), message });
        toast.success(t(dialog.intent === 'renewal' ? 'customerRenewalRequestSent' : 'customerPlanChangeRequestSent'));
      }
      setDialog(null);
    } catch {
      toast.error(t('customerPlanRequestFailed'));
    }
  };

  const dialogTitle = dialog?.intent === 'renewal'
    ? t('customerRenewalDialogTitle')
    : dialog?.intent === 'change'
      ? t('customerPlanChangeDialogTitle').replace('{plan}', dialog.plan.name)
      : t('customerPlanRequestDialogTitle').replace('{plan}', dialog?.plan.name ?? '');
  const dialogDescription = dialog?.intent === 'renewal'
    ? t('customerRenewalDialogDescription')
    : dialog?.intent === 'change'
      ? t('customerPlanChangeDialogDescription').replace('{plan}', dialog.plan.name)
      : dialog?.intent === 'current'
        ? t('customerCurrentPlanNoAction')
        : t('customerPlanRequestDialogDescription');

  return <div className="grid min-w-0 gap-6 sm:gap-7">
    {stateOverride === 'loading' || loading
      ? <DashboardSkeleton variant="subscription" label={t('customerSubscriptionLoading')} />
      : stateOverride === 'error' || hasError
        ? <ErrorState title={t('customerSubscriptionErrorTitle')} description={t('customerSubscriptionErrorDescription')} onRetry={retry} />
        : stateOverride === 'empty' || plans.length === 0
          ? <EmptyState headingLevel={2} title={t('customerNoPlansTitle')} description={t('customerNoPlansDescription')} />
          : <>
            {subscription?.status === 'active' && currentPlan
              ? <CurrentPlanCard subscription={subscription} plan={currentPlan} onRenewal={canRenew ? () => setDialog({ plan: currentPlan, intent: 'renewal' }) : undefined} />
              : <StatusCard subscription={subscription} plan={currentPlan} />}
            <section aria-labelledby="available-tiers-heading" className="grid min-w-0 gap-4">
              <div><p className="font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-teal-700">{t('customerAvailableTiers')}</p><h2 id="available-tiers-heading" className="mt-1 font-display text-2xl font-semibold text-ink-900">{t('customerAvailablePlansHeading')}</h2><p className="mt-1 text-sm leading-6 text-slate-500">{t('customerPlanTierDescription')}</p></div>
              <div className="grid min-w-0 gap-4 lg:grid-cols-3">
                {plans.slice().sort((left, right) => left.sortOrder - right.sortOrder).map((plan) => {
                  const current = subscription?.status === 'active' && plan.code === subscription.packageId;
                  const pending = subscription?.status === 'pending' && plan.code === subscription.packageId;
                  return <TierCard key={plan.code} plan={plan} selected={pending} current={current} pending={pending} highlighted={highlightedPlan === plan.code} onRequest={() => openPlanRequest(plan)} buttonBusy={busy} setCardRef={(code, node) => { if (node) planCardRefs.current.set(code, node); else planCardRefs.current.delete(code); }} />;
                })}
              </div>
            </section>
            <p className="border-l-2 border-teal-500 pl-4 text-sm leading-6 text-slate-500">{t('customerActivationReview')}</p>
          </>}
    <Modal
      open={dialog !== null}
      onOpenChange={(open) => { if (!open && !busy) setDialog(null); }}
      title={dialogTitle}
      description={dialogDescription}
      footer={<div className="flex flex-wrap justify-end gap-3"><Button type="button" variant="outline" size="md" disabled={busy} onClick={() => setDialog(null)}>{t('customerCloseDialog')}</Button><Button type="button" size="md" disabled={!dialog || dialog.intent === 'current'} loading={busy} onClick={() => void submitRequest()}>{t(dialog?.intent === 'renewal' ? 'customerConfirmRenewalRequest' : 'customerConfirmRequest')}</Button></div>}
    >
      {dialog && <div className="grid gap-3 rounded-xl border border-mist-100 bg-white-50 p-4 text-sm">
        <div className="flex flex-wrap justify-between gap-3"><span className="text-slate-500">{t('customerPlan')}</span><span className="font-semibold text-ink-900">{dialog.plan.name}</span></div>
        <div className="flex flex-wrap justify-between gap-3"><span className="text-slate-500">{t('customerMonthlyPrice')}</span><span className="font-semibold text-ink-900">{formatMoney(dialog.plan.priceMonthly)} / {t('customerMonth')}</span></div>
        {dialog.intent === 'choose' && <p className="border-t border-mist-100 pt-3 text-slate-500">{t('customerActivationReview')}</p>}
      </div>}
    </Modal>
  </div>;
}
