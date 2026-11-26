import { Link, useSearchParams } from 'react-router-dom';
import type { PackageDTO, Subscription, SubscriptionStatus, WasteType } from '@medwaste/shared';
import { faArrowRight, faFileCircleCheck } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useManifests, usePickups, usePlans, useProfile, useSubscription } from '../../../hooks/useCustomerData';
import { useAuth } from '../../../lib/auth/AuthProvider';
import { formatCustomerDate, formatKg } from '../../../lib/customer/format';
import { activationSteps, estimatedOverage, latestManifest, nextPickup, packageToDto, usageForPeriod } from '../../../lib/customer/logic';
import { formatMoney } from '../../../lib/format';
import { t, type TranslationKey } from '../../../lib/i18n';
import { Button } from '../../../components/ui/Button';
import { EmptyState } from '../../../components/ui/EmptyState';
import { Card, CardHeading, DashboardSkeleton, ErrorState, PageHeader, PickupDayDots, RequestPickupAction, ResponsiveTable, StatCard, StatusBadge, StreamChip, Timeline, UsageMeter, Banner } from '../../../components/dashboard';
import type { Pickup } from '@medwaste/shared';

const subscriptionStatuses = ['none', 'pending', 'active', 'expired', 'cancelled'] as const;
type ForcedSubscriptionState = (typeof subscriptionStatuses)[number];
const weekdayNameKeys: readonly TranslationKey[] = [
  'customerWeekdaySunday', 'customerWeekdayMonday', 'customerWeekdayTuesday', 'customerWeekdayWednesday',
  'customerWeekdayThursday', 'customerWeekdayFriday', 'customerWeekdaySaturday',
];

function forceSubscriptionState(subscription: Subscription | null | undefined, forced: string | null, customerId: string | undefined, plans: PackageDTO[]): Subscription | null {
  if (!forced || !(subscriptionStatuses as readonly string[]).includes(forced)) return subscription ?? null;
  const forcedState = forced as ForcedSubscriptionState;
  if (forcedState === 'none') return null;
  const now = new Date();
  const activeStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
  const activeEnd = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1)).toISOString();
  const endedStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1)).toISOString();
  const endedEnd = activeStart;
  const current = subscription ?? {
    id: `dev-subscription-${customerId ?? 'customer'}`,
    customerId: customerId ?? 'dev-customer',
    packageId: plans[0]?.code ?? 'dev-plan',
    status: 'pending' as const,
    currentPeriodStart: null,
    currentPeriodEnd: null,
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
  };
  return {
    ...current,
    status: forcedState,
    currentPeriodStart: forcedState === 'pending' ? null : forcedState === 'active' ? activeStart : endedStart,
    currentPeriodEnd: forcedState === 'pending' ? null : forcedState === 'active' ? activeEnd : endedEnd,
  };
}

function pickupWeight(pickup: Pickup): { amount: number; label: string } {
  const actual = pickup.items.reduce((total, item) => total + (item.actualKg ?? 0), 0);
  if (actual > 0) return { amount: actual, label: formatKg(actual) };
  const estimated = pickup.items.reduce((total, item) => total + item.estimatedKg, 0);
  return { amount: estimated, label: `Est. ${formatKg(estimated)}` };
}

function SubscriptionBanner({ status }: { status: SubscriptionStatus | null }) {
  if (status === 'active') return null;
  const title = status === 'pending'
    ? t('customerWaitingForActivation')
    : status === 'expired'
      ? t('customerSubscriptionEnded')
      : status === 'cancelled'
        ? t('customerSubscriptionCancelledBanner')
        : t('customerChoosePlanToStart');
  const description = status === 'pending'
    ? t('customerActivationReview')
    : status === null
      ? t('customerNoPlanDescription')
      : t('customerEndedSubscriptionDescription');
  return <Banner level={2} variant={status === 'pending' ? 'info' : 'warning'} title={title} description={description}>
    <div className="flex flex-wrap items-center gap-3">
      {status && <StatusBadge kind="subscription" status={status} />}
      <Button to="/app/subscription" variant={status === 'pending' ? 'outline' : 'primary'} size="md" trailingIcon={faArrowRight}>{status === 'pending' ? t('customerViewSubscription') : t('customerViewPlans')}</Button>
    </div>
  </Banner>;
}

function SubscriptionSummary({ subscription, plan }: { subscription: Subscription; plan?: PackageDTO }) {
  return <article aria-labelledby="overview-subscription-title">
    <Card className="grid h-full content-start gap-5">
      <CardHeading level={2} titleId="overview-subscription-title" eyebrow={t('customerSubscription')} title={plan?.name ?? subscription.packageId} action={<StatusBadge kind="subscription" status={subscription.status} />} />
      {plan ? <>
        <p className="font-display text-2xl font-semibold tabular-nums text-ink-900">{formatMoney(plan.priceMonthly)} <span className="font-sans text-sm font-medium text-slate-500">/ {t('customerMonth')}</span></p>
        <dl className="grid gap-3 border-t border-mist-100 pt-4 text-sm sm:grid-cols-2">
          <div><dt className="text-xs text-slate-500">{t('customerIncludedWeight')}</dt><dd className="mt-1 font-semibold text-ink-900">{formatKg(plan.includedKgPerMonth)}</dd></div>
          <div><dt className="text-xs text-slate-500">{t('customerPickupsPerWeek')}</dt><dd className="mt-1 font-semibold text-ink-900">{t('customerPlanPickupCount').replace('{count}', String(plan.pickupsPerWeek))}</dd></div>
          {subscription.currentPeriodEnd && <div className="sm:col-span-2"><dt className="text-xs text-slate-500">{t('customerSubscriptionPeriod')}</dt><dd className="mt-1 font-semibold text-ink-900">{formatCustomerDate(subscription.currentPeriodStart ?? subscription.currentPeriodEnd)} – {formatCustomerDate(subscription.currentPeriodEnd)}</dd></div>}
        </dl>
        <div className="grid gap-2 border-t border-mist-100 pt-4"><p className="font-mono text-[9px] font-medium uppercase tracking-wider text-slate-500">{t('customerPickupDays')}</p><PickupDayDots plan={plan} /></div>
      </> : <p className="text-sm leading-6 text-slate-500">{t('customerPlanDetailsUnavailable')}</p>}
      <Link to="/app/subscription" className="inline-flex min-h-11 items-center gap-2 rounded-lg font-semibold text-teal-700 underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500">
        {t('customerManageSubscription')}<FontAwesomeIcon icon={faArrowRight} aria-hidden="true" />
      </Link>
    </Card>
  </article>;
}

function NextPickupCard({ pickup }: { pickup?: Pickup }) {
  if (!pickup) return <article aria-labelledby="next-pickup-title"><Card className="grid h-full content-start gap-4"><CardHeading level={2} titleId="next-pickup-title" eyebrow={t('customerNextPickup')} title={t('customerNoPickupScheduled')} /><p className="text-sm leading-6 text-slate-500">{t('customerNoPickupScheduledDescription')}</p><Link to="/app/pickups/new" className="inline-flex min-h-11 items-center gap-2 font-semibold text-teal-700 underline-offset-4 hover:underline">{t('customerRequestPickup')}<FontAwesomeIcon icon={faArrowRight} aria-hidden="true" /></Link></Card></article>;
  const estimatedKg = pickup.items.reduce((total, item) => total + item.estimatedKg, 0);
  const weekday = new Date(`${pickup.scheduledDate}T12:00:00.000Z`).getUTCDay();
  const streams = [...new Set(pickup.items.map(({ wasteType }) => wasteType))] as WasteType[];
  return <article aria-labelledby="next-pickup-title">
    <Card className="grid h-full content-start gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><p className="font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-slate-500">{t('customerNextPickup')}</p><h2 id="next-pickup-title" className="mt-1 font-display text-xl font-semibold text-ink-900">{formatCustomerDate(pickup.scheduledDate)}</h2></div>
        <StatusBadge kind="pickup" status={pickup.status} />
      </div>
      <p className="text-sm text-slate-500">{t(weekdayNameKeys[weekday]!)} · {pickup.status === 'requested' ? t('customerRequestedAwaitingConfirmation') : t('statusScheduled')}</p>
      <dl className="grid gap-3 border-t border-mist-100 pt-4 text-sm">
        <div className="flex flex-wrap justify-between gap-x-4 gap-y-1"><dt className="text-slate-500">{t('customerEstimatedWeight')}</dt><dd className="font-mono font-medium tabular-nums text-ink-900">{formatKg(estimatedKg)}</dd></div>
        <div className="grid gap-2"><dt className="text-slate-500">{t('customerWasteStreams')}</dt><dd className="flex flex-wrap gap-2">{streams.map((stream) => <StreamChip key={stream} stream={stream} />)}</dd></div>
      </dl>
      <Link to={`/app/pickups/${encodeURIComponent(pickup.id)}`} className="inline-flex min-h-11 items-center gap-2 font-semibold text-teal-700 underline-offset-4 hover:underline">{t('customerViewPickupDetails')}<FontAwesomeIcon icon={faArrowRight} aria-hidden="true" /></Link>
    </Card>
  </article>;
}

function LockedPickupCard() {
  return <article aria-labelledby="locked-pickup-title"><Card className="grid h-full content-start gap-4 bg-white-50">
    <CardHeading level={2} titleId="locked-pickup-title" eyebrow={t('customerNextPickup')} title={t('customerPickupLocked')} />
    <p className="text-sm leading-6 text-slate-500">{t('customerLockedNextPickup')}</p>
    <RequestPickupAction subscription={null} />
  </Card></article>;
}

function NonActiveSubscriptionCard({ subscription, plan }: { subscription: Subscription | null; plan?: PackageDTO }) {
  return <article aria-labelledby="inactive-subscription-title"><Card className="grid h-full content-start gap-4">
    <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-slate-500">{t('customerSubscription')}</p><h2 id="inactive-subscription-title" className="mt-1 font-display text-xl font-semibold text-ink-900">{plan?.name ?? t('customerNoActivePlan')}</h2></div>{subscription && <StatusBadge kind="subscription" status={subscription.status} />}</div>
    {plan ? <>
      <p className="font-display text-xl font-semibold tabular-nums text-ink-900">{formatMoney(plan.priceMonthly)} <span className="font-sans text-sm font-medium text-slate-500">/ {t('customerMonth')}</span></p>
      <dl className="grid gap-2 border-t border-mist-100 pt-3 text-sm sm:grid-cols-2"><div><dt className="text-xs text-slate-500">{t('customerIncludedWeight')}</dt><dd className="mt-1 font-medium">{formatKg(plan.includedKgPerMonth)}</dd></div><div><dt className="text-xs text-slate-500">{t('customerPickupsPerWeek')}</dt><dd className="mt-1 font-medium">{t('customerPlanPickupCount').replace('{count}', String(plan.pickupsPerWeek))}</dd></div></dl>
    </> : <p className="text-sm leading-6 text-slate-500">{t('customerNoPlanDescription')}</p>}
    <Link to="/app/subscription" className="inline-flex min-h-11 items-center gap-2 font-semibold text-teal-700 underline-offset-4 hover:underline">{t('customerGoToSubscription')}<FontAwesomeIcon icon={faArrowRight} aria-hidden="true" /></Link>
  </Card></article>;
}

function NonActiveUsageCard() {
  return <article aria-labelledby="inactive-usage-title"><Card className="grid h-full content-start gap-4">
    <div><p className="font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-slate-500">{t('customerMonthlyUsage')}</p><h2 id="inactive-usage-title" className="mt-1 font-display text-xl font-semibold text-ink-900">—</h2></div>
    <p className="text-sm leading-6 text-slate-500">{t('customerAllowanceStarts')}</p>
  </Card></article>;
}

function ActivationChecklist({ profile, subscription, pickups }: { profile: ReturnType<typeof useProfile>['data']; subscription: Subscription | null; pickups: Pickup[] }) {
  const steps = activationSteps(profile, subscription, pickups);
  const labelKeys: Record<(typeof steps)[number]['id'], TranslationKey> = {
    profile: 'customerStepFacilityProfile', plan: 'customerStepSelectPlan', pickup: 'customerStepFirstPickup',
  };
  const descriptions: Record<(typeof steps)[number]['id'], TranslationKey> = {
    profile: 'customerStepFacilityProfileDescription', plan: 'customerStepSelectPlanDescription', pickup: 'customerStepFirstPickupDescription',
  };
  return <section aria-labelledby="activation-checklist-title" className="rounded-2xl border border-mist-100 bg-white p-5 shadow-sm sm:p-6">
    <div className="mb-5"><p className="font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-teal-700">{t('customerActivationChecklist')}</p><h2 id="activation-checklist-title" className="mt-1 font-display text-xl font-semibold text-ink-900">{t('customerActivationChecklistTitle')}</h2></div>
    <Timeline label={t('customerActivationChecklist')} items={steps.map((step) => ({ id: step.id, label: t(labelKeys[step.id]), description: t(descriptions[step.id]), state: step.state }))} />
  </section>;
}

function RecentPickups({ pickups, manifests }: { pickups: Pickup[]; manifests: ReturnType<typeof useManifests>['data'] }) {
  const recent = pickups.slice().sort((left, right) => right.scheduledDate.localeCompare(left.scheduledDate)).slice(0, 5);
  const manifestByPickup = new Map((manifests ?? []).map((manifest) => [manifest.pickupId, manifest]));
  return <section aria-labelledby="recent-pickups-heading" className="min-w-0 rounded-2xl border border-mist-100 bg-white p-5 shadow-sm sm:p-6">
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3 border-b border-mist-100 pb-4">
      <div><p className="font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-slate-500">{t('customerCollectionLog')}</p><h2 id="recent-pickups-heading" className="mt-1 font-display text-xl font-semibold text-ink-900">{t('customerRecentPickups')}</h2></div>
      <Button to="/app/pickups" variant="outline" size="md" trailingIcon={faArrowRight}>{t('customerSeeAll')}</Button>
    </div>
    <ResponsiveTable
      caption={t('customerRecentPickups')}
      rows={recent}
      rowKey={(pickup) => pickup.id}
      rowLabel={(pickup) => `${pickup.number} · ${formatCustomerDate(pickup.scheduledDate)}`}
      emptyState={t('customerNoRecentPickups')}
      columns={[
        { key: 'date', label: t('customerPickupDate'), render: (pickup) => formatCustomerDate(pickup.scheduledDate) },
        { key: 'number', label: t('customerPickupNumber'), render: (pickup) => <Link to={`/app/pickups/${encodeURIComponent(pickup.id)}`} className="inline-flex min-h-11 items-center font-mono text-[10px] font-medium text-teal-700 underline-offset-4 hover:underline">{pickup.number}</Link> },
        { key: 'status', label: t('customerStatus'), render: (pickup) => <StatusBadge kind="pickup" status={pickup.status} /> },
        { key: 'weight', label: t('customerWeight'), render: (pickup) => <span className="font-mono text-xs tabular-nums">{pickupWeight(pickup).label}</span> },
        { key: 'manifest', label: t('customerManifest'), render: (pickup) => {
          const manifest = manifestByPickup.get(pickup.id);
          return manifest ? <Link to={`/verify/${encodeURIComponent(manifest.verifyCode)}`} className="inline-flex min-h-11 items-center font-semibold text-teal-700 underline-offset-4 hover:underline">{t('customerVerify')}</Link> : <span className="text-slate-500">—</span>;
        } },
      ]}
    />
  </section>;
}

function LatestManifestCard({ manifest }: { manifest: ReturnType<typeof latestManifest> }) {
  const pdfCaptionId = 'manifest-pdf-caption';
  if (!manifest) return <section aria-labelledby="latest-manifest-heading"><Card className="grid h-full content-start gap-4"><CardHeading level={2} titleId="latest-manifest-heading" eyebrow={t('customerLatestManifest')} title={t('customerNoManifest')} /><EmptyState icon={faFileCircleCheck} title={t('customerNoManifest')} description={t('customerNoManifestDescription')} /></Card></section>;
  return <section aria-labelledby="latest-manifest-heading"><Card className="grid h-full content-start gap-5">
    <CardHeading level={2} titleId="latest-manifest-heading" eyebrow={t('customerDigitalRecord')} title={t('customerLatestManifest')} action={<Button to={`/verify/${encodeURIComponent(manifest.verifyCode)}`} variant="outline" size="md">{t('customerVerify')}</Button>} />
    <div className="grid gap-4 rounded-xl border border-mist-100 bg-white-50 p-4">
      <p className="break-all font-mono text-xs font-medium tracking-wide text-ink-900">{manifest.manifestNumber}</p>
      <dl className="grid gap-3 border-t border-mist-100 pt-3 text-sm">
        <div className="flex flex-wrap justify-between gap-2"><dt className="text-slate-500">{t('customerIssuedDate')}</dt><dd className="font-medium text-ink-900">{formatCustomerDate(manifest.createdAt)}</dd></div>
        <div className="flex flex-wrap justify-between gap-2"><dt className="text-slate-500">{t('customerActualWeight')}</dt><dd className="font-mono font-medium tabular-nums text-ink-900">{formatKg(manifest.totalKg)}</dd></div>
        {manifest.collectedBy && <div className="flex flex-wrap justify-between gap-2"><dt className="text-slate-500">{t('pickupCollectedByLabel')}</dt><dd className="font-medium text-ink-900">{t('customerCollectedBy').replace('{name}', manifest.collectedBy)}</dd></div>}
      </dl>
    </div>
    <div className="grid gap-2 sm:grid-cols-2">
      <Button to={`/app/pickups/${encodeURIComponent(manifest.pickupId)}`} variant="outline" size="md">{t('customerView')}</Button>
      <div className="grid justify-items-start gap-1">
        <span title={t('customerPdfExportComingSoon')}>
          <Button type="button" variant="secondary" size="md" disabled aria-describedby={pdfCaptionId}>{t('customerDownloadPdf')}</Button>
        </span>
        <span id={pdfCaptionId} className="text-xs text-slate-500">{t('customerPdfExportComingSoon')}</span>
      </div>
    </div>
  </Card></section>;
}

export function OverviewPage() {
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const profileQuery = useProfile();
  const subscriptionQuery = useSubscription();
  const pickupsQuery = usePickups();
  const manifestsQuery = useManifests();
  const plansQuery = usePlans();
  const stateOverride = import.meta.env.DEV ? searchParams.get('state') : null;
  const subscriptionOverride = import.meta.env.DEV ? searchParams.get('sub') : null;
  const loading = profileQuery.isLoading || subscriptionQuery.isLoading || pickupsQuery.isLoading || manifestsQuery.isLoading || plansQuery.isLoading;
  const error = profileQuery.isError || subscriptionQuery.isError || pickupsQuery.isError || manifestsQuery.isError || plansQuery.isError;
  const effectiveLoading = stateOverride === 'loading' || (stateOverride !== 'empty' && stateOverride !== 'error' && loading);
  const effectiveError = stateOverride === 'error' || (stateOverride !== 'loading' && stateOverride !== 'empty' && error);
  const profile = profileQuery.data;
  const plans = stateOverride === 'empty' ? [] : plansQuery.data ?? [];
  const subscription = forceSubscriptionState(subscriptionQuery.data, stateOverride === 'empty' ? 'none' : subscriptionOverride, profile?.id, plans);
  const pickups = stateOverride === 'empty' ? [] : pickupsQuery.data ?? [];
  const manifests = stateOverride === 'empty' ? [] : manifestsQuery.data ?? [];
  const plan = plans.find(({ code }) => code === subscription?.packageId) ?? (subscription?.currentPackage ? packageToDto(subscription.currentPackage) : undefined);
  const active = subscription?.status === 'active';
  const usedKg = active ? usageForPeriod(pickups, subscription) : 0;
  const overage = plan ? estimatedOverage(usedKg, plan) : 0;
  const next = active ? nextPickup(pickups) : undefined;
  const newestManifest = active ? latestManifest(manifests) : undefined;
  const retry = () => { void Promise.all([profileQuery.refetch(), subscriptionQuery.refetch(), pickupsQuery.refetch(), manifestsQuery.refetch(), plansQuery.refetch()]); };
  const subtitle = profile ? [profile.facilityName, profile.city].filter(Boolean).join(' · ') : user?.name ?? t('customerOverviewSubtitle');

  return <div className="grid min-w-0 gap-6 sm:gap-7">
    <PageHeader title={t('customerOverview')} showTitle={false} subtitle={subtitle} actions={<RequestPickupAction subscription={subscription} />} />
    {effectiveLoading
      ? <DashboardSkeleton variant="overview" label={t('customerOverviewLoading')} />
      : effectiveError
        ? <ErrorState title={t('customerOverviewErrorTitle')} description={t('customerOverviewErrorDescription')} onRetry={retry} />
        : stateOverride === 'empty'
          ? <EmptyState headingLevel={2} title={t('customerOverviewEmptyTitle')} description={t('customerOverviewEmptyDescription')} action={<Button to="/app/subscription" variant="primary" size="md">{t('customerViewPlans')}</Button>} />
          : <>
            <SubscriptionBanner status={subscription?.status ?? null} />
            {active
              ? <>
                <section aria-label={t('customerAccountSummary')} className="grid min-w-0 items-stretch gap-4 lg:grid-cols-3">
                  {subscription && <SubscriptionSummary subscription={subscription} plan={plan} />}
                  {plan && <StatCard level={2} id="monthly-usage" label={t('customerMonthlyUsage')} value={`${formatKg(usedKg)} / ${formatKg(plan.includedKgPerMonth)}`} detail={usedKg > plan.includedKgPerMonth ? t('customerUsageOverBy').replace('{kg}', formatKg(usedKg - plan.includedKgPerMonth)) : t('customerRemainingKg').replace('{kg}', formatKg(plan.includedKgPerMonth - usedKg))}>
                    <UsageMeter usedKg={usedKg} includedKg={plan.includedKgPerMonth} />
                    <dl className="grid gap-2 border-t border-mist-100 pt-3 text-xs sm:grid-cols-2">
                      <div><dt className="text-slate-500">{t('customerRemainingAllowance')}</dt><dd className="mt-1 font-semibold text-ink-900">{usedKg > plan.includedKgPerMonth ? t('customerUsageOverBy').replace('{kg}', formatKg(usedKg - plan.includedKgPerMonth)) : formatKg(plan.includedKgPerMonth - usedKg)}</dd></div>
                      <div><dt className="text-slate-500">{t('customerOverageRate')}</dt><dd className="mt-1 font-semibold text-ink-900">{formatMoney(plan.overagePricePerKg)} / {t('customerPerKg')}</dd></div>
                      {overage > 0 && <div className="sm:col-span-2"><dt className="text-slate-500">{t('customerEstimatedOverage')}</dt><dd className="mt-1 font-semibold text-ink-900">{formatMoney(overage)}</dd></div>}
                    </dl>
                  </StatCard>}
                  <NextPickupCard pickup={next} />
                </section>
                <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(18rem,1fr)]">
                  <RecentPickups pickups={pickups} manifests={manifests} />
                  <LatestManifestCard manifest={newestManifest} />
                </div>
              </>
              : <>
                <section aria-label={t('customerAccountSummary')} className="grid min-w-0 items-stretch gap-4 lg:grid-cols-3">
                  <NonActiveSubscriptionCard subscription={subscription} plan={plan} />
                  <NonActiveUsageCard />
                  <LockedPickupCard />
                </section>
                {pickups.length === 0 && profile && <ActivationChecklist profile={profile} subscription={subscription} pickups={pickups} />}
              </>}
          </>}
  </div>;
}
