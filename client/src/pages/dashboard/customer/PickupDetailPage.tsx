import { useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import type { Pickup } from '@medwaste/shared';
import { Button } from '../../../components/ui/Button';
import { EmptyState } from '../../../components/ui/EmptyState';
import { Modal } from '../../../components/ui/Modal';
import { useToast } from '../../../components/ui/Toast';
import { Card, CardHeading, DashboardSkeleton, ErrorState, PageHeader, RequestPickupAction, ResponsiveTable, StatusBadge, StreamChip, Timeline } from '../../../components/dashboard';
import { useCancelPickup, useManifests, usePickup, useProfile, useSubscription } from '../../../hooks/useCustomerData';
import { ApiError } from '../../../lib/api';
import { formatCustomerDate, formatKg } from '../../../lib/customer/format';
import { buildPickupTimeline } from '../../../lib/customer/pickups';
import { t } from '../../../lib/i18n';

function forcedState(search: string): 'loading' | 'empty' | 'error' | null {
  if (!import.meta.env.DEV) return null;
  const state = new URLSearchParams(search).get('state');
  return state === 'loading' || state === 'empty' || state === 'error' ? state : null;
}

function MissingPickup() {
  return <EmptyState headingLevel={2} title={t('pickupNotFoundTitle')} description={t('pickupNotFoundDescription')} action={<Button to="/app/pickups" variant="primary">{t('pickupBackToList')}</Button>} />;
}

function actualWeight(pickup: Pickup): number | null {
  if (pickup.status !== 'collected' && pickup.status !== 'completed') return null;
  if (!pickup.items.every((item) => item.actualKg !== undefined)) return null;
  return pickup.items.reduce((sum, item) => sum + (item.actualKg ?? 0), 0);
}

export function PickupDetailPage() {
  const { pickupId = '' } = useParams();
  const location = useLocation();
  const pickupQuery = usePickup(pickupId);
  const profileQuery = useProfile();
  const manifestsQuery = useManifests();
  const subscriptionQuery = useSubscription();
  const cancelMutation = useCancelPickup();
  const toast = useToast();
  const [confirmCancel, setConfirmCancel] = useState(false);
  const forced = forcedState(location.search);

  if (forced === 'loading') return <DashboardSkeleton variant="table" label={t('pickupDetailLoading')} />;
  if (forced === 'empty' || (pickupQuery.isError && pickupQuery.error instanceof ApiError && pickupQuery.error.code === 'NOT_FOUND')) return <MissingPickup />;
  if (forced === 'error' || pickupQuery.isError || profileQuery.isError || manifestsQuery.isError || subscriptionQuery.isError) {
    return <div className="grid gap-6"><PageHeader title={t('pickupPageTitle')} /><ErrorState title={t('pickupDetailErrorTitle')} description={t('pickupDetailErrorDescription')} onRetry={() => { void pickupQuery.refetch(); void profileQuery.refetch(); void manifestsQuery.refetch(); void subscriptionQuery.refetch(); }} /></div>;
  }
  if (pickupQuery.isLoading || profileQuery.isLoading || manifestsQuery.isLoading || subscriptionQuery.isLoading || !pickupQuery.data) {
    return <DashboardSkeleton variant="table" label={t('pickupDetailLoading')} />;
  }

  const pickup = pickupQuery.data;
  const estimatedTotal = pickup.items.reduce((sum, item) => sum + item.estimatedKg, 0);
  const actualTotal = actualWeight(pickup);
  const weightDelta = actualTotal === null ? null : actualTotal - estimatedTotal;
  const manifest = manifestsQuery.data?.find(({ pickupId: manifestPickupId }) => manifestPickupId === pickup.id);
  const canCancel = pickup.status === 'requested' || pickup.status === 'scheduled';
  const timeline = buildPickupTimeline(pickup);
  const timelineItems = timeline.items.map((item) => ({ ...item, current: item.current || item.state === 'next' }));
  const itemColumns = [
    { key: 'stream', label: t('pickupColumnStreams'), render: (item: Pickup['items'][number]) => <StreamChip stream={item.wasteType} /> },
    { key: 'estimated', label: t('pickupEstimatedWeight'), render: (item: Pickup['items'][number]) => <span className="font-mono text-xs tabular-nums">{formatKg(item.estimatedKg)}</span> },
    { key: 'actual', label: t('pickupActualWeight'), render: (item: Pickup['items'][number]) => <span className="font-mono text-xs tabular-nums">{item.actualKg === undefined ? '–' : formatKg(item.actualKg)}</span> },
  ] as const;

  const cancelPickup = async () => {
    try {
      await cancelMutation.mutateAsync(pickup.id);
      setConfirmCancel(false);
      toast.success(t('pickupCancelledToast'));
    } catch {
      toast.error(t('pickupCancelFailed'));
    }
  };

  return <section className="grid min-w-0 gap-6">
    <nav aria-label={t('pickupBreadcrumb')} className="flex flex-wrap items-center gap-2 text-sm text-slate-500">
      <Link to="/app/pickups" className="min-h-11 inline-flex items-center rounded-md text-teal-700 underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500">{t('pickupBackToList')}</Link><span aria-hidden="true">/</span><span aria-current="page" className="font-mono text-xs text-ink-900">{pickup.number}</span>
    </nav>
    <header className="grid min-w-0 gap-4 sm:flex sm:items-end sm:justify-between">
      <div className="grid min-w-0 gap-2">
        <h2 className="font-mono text-xl font-semibold tracking-wide text-ink-900">{pickup.number}</h2>
        <div className="flex flex-wrap items-center gap-3"><StatusBadge kind="pickup" status={pickup.status} /><span className="text-sm text-slate-500">{t('pickupScheduledFor')} {formatCustomerDate(pickup.scheduledDate)}</span></div>
      </div>
      <div className="flex flex-wrap items-center gap-3"><RequestPickupAction subscription={subscriptionQuery.data} /><Button type="button" variant="outline" disabled={!canCancel || cancelMutation.isPending} onClick={() => setConfirmCancel(true)}>{t('pickupCancelAction')}</Button></div>
    </header>
    {!canCancel && <p className="-mt-3 max-w-2xl text-sm text-slate-500">{t('pickupCannotCancel')} <Link to="/contact" className="font-semibold text-teal-700 underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500">{t('navContact')}</Link>.</p>}

    <div className="grid gap-4 sm:grid-cols-3">
      <Card><CardHeading level={3} title={t('pickupDateTile')} /><p className="mt-4 font-display text-xl font-semibold text-ink-900">{formatCustomerDate(pickup.scheduledDate)}</p></Card>
      <Card><CardHeading level={3} title={t('pickupEstimatedWeight')} /><p className="mt-4 font-display text-xl font-semibold tabular-nums text-ink-900">{formatKg(estimatedTotal)}</p></Card>
      <Card><CardHeading level={3} title={t('pickupActualWeight')} /><p className="mt-4 font-display text-xl font-semibold tabular-nums text-ink-900">{actualTotal === null ? '–' : formatKg(actualTotal)}</p>{weightDelta !== null && <p className="mt-1 text-xs text-slate-500">{weightDelta > 0 ? '+' : weightDelta < 0 ? '−' : ''}{formatKg(Math.abs(weightDelta))} {t('pickupComparedWithEstimate')}</p>}</Card>
    </div>

    <Card><CardHeading level={3} title={t('pickupTimelineTitle')} action={timeline.progress !== null && <span className="font-mono text-xs text-slate-500">{t('pickupTimelineProgress').replace('{current}', String(timeline.progress)).replace('{total}', String(timeline.totalSteps))}</span>} /><Timeline label={t('pickupTimelineTitle')} items={timelineItems} className="mt-5" /></Card>

    <Card className="grid gap-4"><CardHeading level={3} title={t('pickupItemsTitle')} /><ResponsiveTable caption={t('pickupItemsCaption')} columns={itemColumns} rows={pickup.items} rowKey={({ id }) => id} footer={<div className="grid gap-2 sm:grid-cols-3"><span className="font-semibold">{t('pickupTotals')}</span><span>{t('pickupEstimatedWeight')}: <strong className="font-mono">{formatKg(estimatedTotal)}</strong></span><span>{t('pickupActualWeight')}: <strong className="font-mono">{actualTotal === null ? '–' : formatKg(actualTotal)}</strong></span></div>} /><div className="grid gap-2 border-t border-mist-100 pt-4 sm:grid-cols-3 md:hidden"><span className="font-semibold text-ink-900">{t('pickupTotals')}</span><span className="text-sm text-slate-500">{t('pickupEstimatedWeight')}: <strong className="font-mono text-ink-900">{formatKg(estimatedTotal)}</strong></span><span className="text-sm text-slate-500">{t('pickupActualWeight')}: <strong className="font-mono text-ink-900">{actualTotal === null ? '–' : formatKg(actualTotal)}</strong></span></div></Card>

    <div className="grid min-w-0 gap-4 lg:grid-cols-2">
      {manifest && <Card className="grid content-start gap-4"><CardHeading level={3} eyebrow={t('pickupManifest')} title={manifest.manifestNumber} /><dl className="grid gap-3 text-sm sm:grid-cols-2"><div><dt className="text-slate-500">{t('pickupIssuedDate')}</dt><dd className="mt-1 font-semibold text-ink-900">{formatCustomerDate(manifest.collectedAt)}</dd></div><div><dt className="text-slate-500">{t('pickupRecordedWeight')}</dt><dd className="mt-1 font-semibold text-ink-900">{formatKg(manifest.totalKg)}</dd></div>{manifest.collectedBy && <div><dt className="text-slate-500">{t('pickupCollectedByLabel')}</dt><dd className="mt-1 font-semibold text-ink-900">{t('pickupCollectedBy').replace('{name}', manifest.collectedBy)}</dd></div>}</dl><Link to={`/verify/${manifest.verifyCode}`} className="inline-flex min-h-11 w-fit items-center rounded-xl border border-mist-100 px-4 text-sm font-semibold text-teal-700 hover:bg-mist-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500">{t('pickupVerifyManifest')}</Link><div className="grid justify-items-start gap-1"><Button type="button" variant="outline" disabled>{t('pickupDownloadPdf')}</Button><span className="text-xs text-slate-500">{t('pickupPdfComingSoon')}</span></div></Card>}
      <Card className="grid content-start gap-4"><CardHeading level={3} title={t('pickupCollectionPoint')} /><p className="font-semibold text-ink-900">{profileQuery.data?.facilityName ?? t('pickupFacilityFallback')}</p><p className="text-sm text-slate-500">{[profileQuery.data?.address, profileQuery.data?.city].filter(Boolean).join(', ') || t('pickupAddressUnavailable')}</p>{pickup.note && <div className="border-t border-mist-100 pt-3"><p className="font-mono text-[10px] font-medium uppercase tracking-wider text-slate-500">{t('pickupHandoverNotes')}</p><p className="mt-1 text-sm leading-6 text-ink-900">{pickup.note}</p></div>}</Card>
    </div>

    <Modal open={confirmCancel} onOpenChange={setConfirmCancel} title={t('pickupCancelDialogTitle')} description={t('pickupCancelDialogDescription')} footer={<div className="flex flex-wrap justify-end gap-3"><Button variant="outline" onClick={() => setConfirmCancel(false)} disabled={cancelMutation.isPending}>{t('pickupKeepPickup')}</Button><Button variant="primary" onClick={() => void cancelPickup()} disabled={cancelMutation.isPending}>{cancelMutation.isPending ? t('pickupCancelling') : t('pickupConfirmCancel')}</Button></div>}>
      <p className="text-sm leading-6 text-slate-500">{pickup.number} · {formatCustomerDate(pickup.scheduledDate)}</p>
    </Modal>
  </section>;
}
