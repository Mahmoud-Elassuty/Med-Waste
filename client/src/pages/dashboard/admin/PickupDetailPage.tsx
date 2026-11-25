import { useState, type FormEvent } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faCopy, faTriangleExclamation } from '@fortawesome/free-solid-svg-icons';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { countPickupsInWeek, type Pickup, type PickupStatus } from '@medwaste/shared';
import { formatMoneyPiasters, egpToPiasters } from '@medwaste/shared';
import { Button } from '../../../components/ui/Button';
import { EmptyState } from '../../../components/ui/EmptyState';
import { useToast } from '../../../components/ui/Toast';
import { Card, CardHeading, DashboardSkeleton, ErrorState, PageHeader, PickupDayDots, ResponsiveTable, StatusBadge, StreamChip, Timeline, UsageMeter } from '../../../components/dashboard';
import { useAdminCustomer, useAdminCustomerSubscription, useAdminManifests, useAdminPickup, useAdminPickupNotes, useAdminPickups, useCreateAdminPickupNote } from '../../../hooks/useAdminPickups';
import { usePlans } from '../../../hooks/useCustomerData';
import { buildPickupTimeline } from '../../../lib/customer/pickups';
import { estimatedOverage, usageForPeriod } from '../../../lib/customer/logic';
import { formatCustomerDate, formatCustomerTimestamp, formatKg } from '../../../lib/customer/format';
import { todayInCairo } from '../../../lib/admin/pickups';
import { t, type TranslationKey } from '../../../lib/i18n';
import { PickupActionDialog, type PickupDialogAction } from './PickupActionDialog';
import { PickupActionMenu, type PickupMenuAction } from './PickupActionMenu';
import { RecordCollectionDialog } from './RecordCollectionDialog';

function forcedState(search: string): 'loading' | 'empty' | 'error' | null {
  if (!import.meta.env.DEV) return null;
  const state = new URLSearchParams(search).get('state');
  return state === 'loading' || state === 'empty' || state === 'error' ? state : null;
}

function totalActual(pickup: Pickup): number | null {
  if (!pickup.items.every(({ actualKg }) => actualKg !== undefined)) return null;
  return pickup.items.reduce((total, item) => total + (item.actualKg ?? 0), 0);
}

function actionMatrix(pickup: Pickup): { primary?: 'schedule' | 'record' | 'reschedule'; secondary: PickupDialogAction[] } {
  if (pickup.status === 'requested') return { primary: 'schedule', secondary: ['cancel'] };
  if (pickup.status === 'scheduled') return {
    primary: 'record',
    secondary: ['reschedule', ...(pickup.scheduledDate <= todayInCairo() ? ['miss' as const] : []), 'cancel'],
  };
  if (pickup.status === 'missed') return { primary: 'reschedule', secondary: [] };
  return { secondary: [] };
}

function reasonLabel(reason: string, status?: PickupStatus): string {
  const keys: Record<string, TranslationKey> = {
    customer_unavailable: 'adminPickupMissReasonUnavailable', access_problem: 'adminPickupMissReasonAccess',
    other: 'adminPickupReasonOther',
    facility_unavailable: 'adminPickupRescheduleFacility', facility_closed: 'adminPickupCancelFacility',
  };
  if (reason === 'customer_request') return t(status === 'cancelled' ? 'adminPickupCancelCustomer' : 'adminPickupRescheduleCustomerRequest');
  return t(keys[reason] ?? 'adminPickupReasonOther');
}

export function AdminPickupDetailPage() {
  const { pickupId = '' } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const [action, setAction] = useState<PickupDialogAction | null>(null);
  const [collectionOpen, setCollectionOpen] = useState(false);
  const [noteText, setNoteText] = useState('');
  const [noteError, setNoteError] = useState('');
  const toast = useToast();
  const pickupQuery = useAdminPickup(pickupId);
  const allPickupsQuery = useAdminPickups();
  const notesQuery = useAdminPickupNotes(pickupId);
  const manifestsQuery = useAdminManifests();
  const plansQuery = usePlans();
  const forced = forcedState(location.search);
  const customerId = pickupQuery.data?.customerId ?? '';
  const customerQuery = useAdminCustomer(customerId, Boolean(pickupQuery.data));
  const subscriptionQuery = useAdminCustomerSubscription(customerId, Boolean(pickupQuery.data));
  const noteMutation = useCreateAdminPickupNote();
  const retry = () => { void Promise.all([pickupQuery.refetch(), allPickupsQuery.refetch(), notesQuery.refetch(), manifestsQuery.refetch(), plansQuery.refetch(), customerQuery.refetch(), subscriptionQuery.refetch()]); };

  if (forced === 'loading' || (forced !== 'error' && forced !== 'empty' && (pickupQuery.isLoading || allPickupsQuery.isLoading || notesQuery.isLoading || manifestsQuery.isLoading || plansQuery.isLoading || (Boolean(customerId) && (customerQuery.isLoading || subscriptionQuery.isLoading))))) {
    return <DashboardSkeleton variant="overview" label={t('adminPickupDetailLoading')} />;
  }
  if (forced === 'empty' || (pickupQuery.isError && pickupQuery.error instanceof Error && 'code' in pickupQuery.error && pickupQuery.error.code === 'NOT_FOUND')) {
    return <Card><EmptyState headingLevel={2} title={t('adminPickupNotFoundTitle')} description={t('adminPickupNotFoundDescription')} action={<Button to="/admin/pickups" variant="primary">{t('adminPickupBack')}</Button>} /></Card>;
  }
  if (forced === 'error' || pickupQuery.isError || allPickupsQuery.isError || notesQuery.isError || manifestsQuery.isError || plansQuery.isError || customerQuery.isError || subscriptionQuery.isError) {
    return <div className="grid min-w-0 gap-6"><PageHeader title={t('adminPickupsTitle')} showTitle={false} /><ErrorState title={t('adminPickupDetailErrorTitle')} description={t('adminPickupDetailErrorDescription')} retryLabel={t('adminPickupTryAgain')} onRetry={retry} /></div>;
  }

  const pickup = pickupQuery.data;
  const customer = customerQuery.data;
  if (!pickup || !customer || !allPickupsQuery.data || !plansQuery.data || !manifestsQuery.data || !notesQuery.data) return <DashboardSkeleton variant="overview" label={t('adminPickupDetailLoading')} />;
  const plan = plansQuery.data.find(({ code }) => code === pickup.packageId);
  const subscription = subscriptionQuery.data;
  const customerPickups = allPickupsQuery.data.filter(({ customerId: owner }) => owner === customer.id);
  const usedKg = usageForPeriod(customerPickups, subscription);
  const pickupsThisWeek = plan ? countPickupsInWeek(allPickupsQuery.data, customer.id, todayInCairo()) : 0;
  const overageEstimate = plan ? estimatedOverage(usedKg, plan) : 0;
  const manifest = pickup.status === 'completed' ? manifestsQuery.data.find(({ pickupId: owner }) => owner === pickup.id) : undefined;
  const actual = totalActual(pickup);
  const estimated = pickup.items.reduce((sum, item) => sum + item.estimatedKg, 0);
  const actions = actionMatrix(pickup);
  const timeline = buildPickupTimeline(pickup).items.map((item) => {
    const event = pickup.statusHistory.find((entry) => item.id === `stage-${entry.to}` || item.id.endsWith(entry.id));
    return event?.reason ? { ...item, description: `${item.description ?? ''}${item.description ? ' · ' : ''}${t('adminPickupReasonDisplay').replace('{reason}', reasonLabel(event.reason, event.to))}` } : item;
  });
  const itemColumns = [
    { key: 'stream', label: t('adminPickupColumnStreams'), render: (item: Pickup['items'][number]) => <StreamChip stream={item.wasteType} /> },
    { key: 'estimate', label: t('adminPickupEstimatedKg'), render: (item: Pickup['items'][number]) => <span className="font-mono text-xs tabular-nums">{formatKg(item.estimatedKg)}</span> },
    { key: 'actual', label: t('adminPickupActualKg'), render: (item: Pickup['items'][number]) => <span className="font-mono text-xs tabular-nums">{item.actualKg === undefined ? t('adminPickupActualMissing') : formatKg(item.actualKg)}</span> },
  ] as const;

  const saveNote = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!noteText.trim()) { setNoteError(t('adminPickupNoteRequired')); return; }
    setNoteError('');
    try {
      await noteMutation.mutateAsync({ id: pickup.id, text: noteText.trim() });
      setNoteText('');
      toast.success(t('adminPickupNoteSaved'));
    } catch {
      setNoteError(t('adminPickupNoteFailed'));
    }
  };

  const copyVerificationCode = async () => {
    if (!manifest) return;
    try {
      await navigator.clipboard.writeText(manifest.verifyCode);
      toast.success(t('adminPickupCopied'));
    } catch {
      toast.error(t('adminPickupCopyFailed'));
    }
  };

  const secondaryButtons = actions.secondary.map((secondaryAction) => <Button key={secondaryAction} type="button" variant="outline" size="sm" onClick={() => setAction(secondaryAction)}>{secondaryAction === 'cancel' ? t('adminPickupCancel') : secondaryAction === 'miss' ? t('adminPickupMarkMissed') : t('adminPickupReschedule')}</Button>);
  const handleMenuAction = (selected: PickupMenuAction) => {
    if (selected === 'record') setCollectionOpen(true);
    else setAction(selected);
  };

  return <div className="grid min-w-0 gap-5 sm:gap-6">
    <Link to="/admin/pickups" className="inline-flex min-h-11 w-fit items-center rounded-md text-sm font-semibold text-teal-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500">← {t('adminPickupBack')}</Link>
    <PageHeader title={pickup.number} subtitle={<span className="flex flex-wrap items-center gap-2"><StatusBadge kind="pickup" status={pickup.status} /><span>{t('adminPickupRequestedDate').replace('{date}', formatCustomerDate(pickup.createdAt))}</span><span aria-hidden="true">·</span><span>{t(pickup.status === 'scheduled' ? 'adminPickupConfirmedDate' : 'adminPickupPreferredDate')}: {formatCustomerDate(pickup.scheduledDate)}</span></span>} actions={<div className="flex flex-wrap items-center gap-2">
      {actions.primary === 'schedule' && <Button type="button" onClick={() => setAction('schedule')}>{t('adminPickupConfirmDate')}</Button>}
      {actions.primary === 'record' && <Button type="button" onClick={() => setCollectionOpen(true)}>{t('adminPickupRecordCollection')}</Button>}
      {actions.primary === 'reschedule' && <Button type="button" onClick={() => setAction('reschedule')}>{t('adminPickupReschedule')}</Button>}
      {actions.secondary.length > 0 && <div className="hidden flex-wrap gap-2 sm:flex">{secondaryButtons}</div>}
      {actions.secondary.length > 0 && <div className="sm:hidden"><PickupActionMenu pickup={pickup} secondaryOnly showDetailsLink={false} onAction={handleMenuAction} /></div>}
    </div>} />

    <div className="grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(18rem,0.9fr)]">
      <div className="grid min-w-0 content-start gap-4">
        <Card className="grid gap-4">
          <CardHeading level={2} title={t('adminPickupDetails')} />
          <dl className="grid min-w-0 gap-4 sm:grid-cols-2">
            <div><dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">{pickup.status === 'scheduled' ? t('adminPickupConfirmedDate') : t('adminPickupPreferredDate')}</dt><dd className="mt-1 font-medium text-ink-900">{formatCustomerDate(pickup.scheduledDate)}</dd></div>
            <div><dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t('adminPickupContact')}</dt><dd className="mt-1 break-words font-medium text-ink-900">{customer.contactName}</dd><dd className="text-sm text-slate-500">{customer.phone}</dd></div>
            <div><dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t('adminPickupAddress')}</dt><dd className="mt-1 break-words font-medium text-ink-900">{[pickup.address ?? customer.address, pickup.city ?? customer.city].filter(Boolean).join(', ') || t('adminPickupAddressUnavailable')}</dd></div>
            {pickup.note && <div className="sm:col-span-2"><dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t('adminPickupHandoverNotes')}</dt><dd className="mt-1 whitespace-pre-wrap text-sm leading-6 text-ink-900">{pickup.note}</dd></div>}
            {pickup.status === 'missed' && pickup.statusHistory.filter(({ to }) => to === 'missed').at(-1)?.reason && <div><dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t('adminPickupMissReason')}</dt><dd className="mt-1 text-sm text-ink-900">{reasonLabel(pickup.statusHistory.filter(({ to }) => to === 'missed').at(-1)!.reason!, 'missed')}</dd></div>}
          </dl>
        </Card>
        <Card className="grid min-w-0 gap-4"><CardHeading level={2} title={t('adminPickupStreams')} /><ResponsiveTable caption={t('adminPickupStreams')} columns={itemColumns} rows={pickup.items} rowKey={({ id }) => id} footer={<div className="grid gap-2 sm:grid-cols-3"><span className="font-semibold">{t('adminPickupTotals')}</span><span>{t('adminPickupEstimatedKg')}: <strong className="font-mono">{formatKg(estimated)}</strong></span><span>{t('adminPickupActualKg')}: <strong className="font-mono">{actual === null ? t('adminPickupActualMissing') : formatKg(actual)}</strong></span></div>} /></Card>
        <Card className="grid gap-4"><CardHeading level={2} title={t('adminPickupTimeline')} /><Timeline label={t('adminPickupTimeline')} items={timeline} /></Card>
      </div>

      <div className="grid min-w-0 content-start gap-4">
        <Card className="grid min-w-0 gap-4">
          <CardHeading level={2} title={t('adminPickupCustomerCard')} />
          <div className="grid min-w-0 gap-1"><h3 className="break-words font-display text-xl font-semibold text-ink-900">{customer.facilityName}</h3><p className="text-sm text-slate-500">{customer.city} · {customer.contactName}</p><p className="break-all text-sm text-slate-500">{customer.phone}</p></div>
          <dl className="grid gap-3 text-sm"><div className="flex items-center justify-between gap-3"><dt className="text-slate-500">{t('adminPickupPlan')}</dt><dd className="text-right font-medium text-ink-900">{plan?.name ?? t('adminPickupNoPackage')}</dd></div><div className="flex items-center justify-between gap-3"><dt className="text-slate-500">{t('adminPickupSubscription')}</dt><dd>{subscription ? <StatusBadge kind="subscription" status={subscription.status} /> : <span className="text-slate-500">{t('adminPickupNoSubscription')}</span>}</dd></div></dl>
          {subscription?.status !== 'active' && <p className="rounded-xl border border-status-ontheway/25 bg-status-ontheway/10 p-3 text-sm text-ink-900"><FontAwesomeIcon icon={faTriangleExclamation} aria-hidden="true" className="mr-2" />{t('adminPickupSubscriptionInactive')}</p>}
          {plan && <>
            <div className="grid gap-2 border-t border-mist-100 pt-4"><p className="text-sm font-semibold text-ink-900">{t('adminPickupUsage').replace('{used}', formatKg(usedKg)).replace('{included}', formatKg(plan.includedKgPerMonth))}</p><UsageMeter usedKg={usedKg} includedKg={plan.includedKgPerMonth} label={t('adminPickupUsageLabel')} />{usedKg > plan.includedKgPerMonth && <p className="text-xs text-slate-500">{t('adminPickupEstimatedOverage').replace('{amount}', formatMoneyPiasters(egpToPiasters(overageEstimate)))}</p>}</div>
            <div className="grid gap-2"><p className="text-sm font-semibold text-ink-900">{t('adminPickupPickupsPerWeek').replace('{used}', String(pickupsThisWeek)).replace('{limit}', String(plan.pickupsPerWeek))}</p><PickupDayDots plan={plan} /></div>
          </>}
          <Button to="/admin/customers" variant="outline">{t('adminPickupViewCustomer')}</Button>
        </Card>

        {manifest && <Card className="grid gap-4"><CardHeading level={2} eyebrow={t('adminPickupManifest')} title={<Link to={`/admin/pickups/manifests/${encodeURIComponent(manifest.manifestNumber)}`}>{manifest.manifestNumber}</Link>} />
          <dl className="grid gap-3 text-sm"><div><dt className="text-slate-500">{t('adminPickupIssued')}</dt><dd className="mt-1 font-medium text-ink-900">{formatCustomerDate(manifest.collectedAt)}</dd></div><div><dt className="text-slate-500">{t('adminPickupTotal')}</dt><dd className="mt-1 font-mono text-ink-900">{formatKg(manifest.totalKg)}</dd></div><div><dt className="text-slate-500">{t('adminPickupVerificationCode')}</dt><dd className="mt-1 flex min-w-0 flex-wrap items-center gap-2"><code className="break-all font-mono text-xs text-ink-900">{manifest.verifyCode}</code><Button type="button" variant="outline" size="sm" aria-label={t('adminPickupCopyCodeLabel')} leadingIcon={faCopy} onClick={() => void copyVerificationCode()}>{t('adminPickupCopyCode')}</Button></dd></div></dl>
          <Link to={`/verify/${encodeURIComponent(manifest.verifyCode)}`} className="inline-flex min-h-11 w-fit items-center rounded-xl text-sm font-semibold text-teal-700 underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500">{t('adminPickupVerifyManifest')}</Link>
          <div className="grid justify-items-start gap-1"><Button type="button" variant="outline" disabled>{t('adminPickupDownloadPdf')}</Button><span className="text-xs text-slate-500">{t('adminPickupManifestComingSoon')}</span></div>
        </Card>}

        <Card className="grid gap-4"><CardHeading level={2} title={t('adminPickupInternalNotes')} />
          {notesQuery.data.length ? <ol className="grid gap-3">{notesQuery.data.map((note) => <li key={note.id} className="grid gap-1 border-b border-mist-100 pb-3 last:border-0 last:pb-0"><p className="whitespace-pre-wrap text-sm leading-6 text-ink-900">{note.text}</p><p className="font-mono text-[10px] text-slate-500">{note.authorName} · {formatCustomerTimestamp(note.createdAt)}</p></li>)}</ol> : <p className="text-sm text-slate-500">{t('adminPickupNoInternalNotes')}</p>}
          <form onSubmit={(event) => void saveNote(event)} className="grid gap-2 border-t border-mist-100 pt-4"><label htmlFor="admin-pickup-internal-note" className="text-sm font-semibold text-ink-900">{t('adminPickupAddInternalNote')}</label><textarea id="admin-pickup-internal-note" value={noteText} onChange={(event) => { setNoteText(event.target.value); setNoteError(''); }} maxLength={1000} rows={4} placeholder={t('adminPickupInternalNotePlaceholder')} aria-invalid={Boolean(noteError) || undefined} aria-describedby={noteError ? 'admin-pickup-note-error' : undefined} className="w-full rounded-xl border border-mist-100 px-3 py-2 text-sm text-ink-900 placeholder:text-slate-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500" /><p className="text-right font-mono text-[10px] text-slate-500">{noteText.length} / 1000</p>{noteError && <p id="admin-pickup-note-error" role="alert" className="text-sm text-status-missed">{noteError}</p>}<Button type="submit" disabled={!noteText.trim() || noteMutation.isPending} loading={noteMutation.isPending}>{t('adminPickupSaveNote')}</Button></form>
        </Card>
      </div>
    </div>
    {action && <PickupActionDialog key={`${pickup.id}-${action}`} pickup={pickup} action={action} facilityName={customer.facilityName} packageInfo={plan} onOpenChange={(open) => { if (!open) setAction(null); }} onSuccess={() => setAction(null)} />}
    {collectionOpen && <RecordCollectionDialog pickup={pickup} onOpenChange={(open) => { if (!open) setCollectionOpen(false); }} onViewManifest={(number) => navigate(`/admin/pickups/manifests/${encodeURIComponent(number)}`)} onBackToPickups={() => navigate('/admin/pickups')} />}
  </div>;
}
