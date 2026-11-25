import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faTrashCan } from '@fortawesome/free-solid-svg-icons';
import { WASTE_TYPES, egpToPiasters, formatMoneyPiasters, type Manifest, type PackageDTO, type Pickup, type WasteType } from '@medwaste/shared';
import { Button } from '../../../components/ui/Button';
import { Modal } from '../../../components/ui/Modal';
import { useAdminCustomer, useAdminCustomerSubscription, useAdminPickups, useCollectAdminPickup, useCompleteAdminPickup } from '../../../hooks/useAdminPickups';
import { usePlans } from '../../../hooks/useCustomerData';
import { useQueryClient } from '@tanstack/react-query';
import { estimatedOverage, usageForPeriod } from '../../../lib/customer/logic';
import { formatKg } from '../../../lib/customer/format';
import { cairoDateTimeInputValue, cairoDateTimeToIso } from '../../../lib/admin/pickups';
import { queryKeys } from '../../../lib/queryKeys';
import { getAdminManifests } from '../../../lib/api';
import { t, type TranslationKey } from '../../../lib/i18n';
import { StreamChip } from '../../../components/dashboard/StreamChip';

const wasteLabels: Record<WasteType, TranslationKey> = {
  infectious: 'wasteInfectious', sharps: 'wasteSharps', pathological: 'wastePathological',
  pharmaceutical: 'wastePharmaceutical', chemical: 'wasteChemical', general: 'wasteGeneral',
};

interface CollectionRow { wasteType: WasteType; estimatedKg: number; actualKg: string; }
interface CollectionSuccess { manifest: Manifest; totalKg: number; }

function initialRows(pickup: Pickup): CollectionRow[] {
  return pickup.items.map(({ wasteType, estimatedKg, actualKg }) => ({ wasteType, estimatedKg, actualKg: actualKg === undefined ? '' : String(actualKg) }));
}

function errorForCollection(error: unknown): string {
  if (error && typeof error === 'object' && 'code' in error && error.code === 'INVALID_TRANSITION') return t('adminCollectionInvalidTransition');
  return t('adminCollectionErrorDescription');
}

export function RecordCollectionDialog({ pickup, onOpenChange, onViewManifest, onBackToPickups }: {
  pickup: Pickup;
  onOpenChange: (open: boolean) => void;
  onViewManifest: (manifestNumber: string) => void;
  onBackToPickups: () => void;
}) {
  const [rows, setRows] = useState(() => initialRows(pickup));
  const [streamToAdd, setStreamToAdd] = useState<WasteType | ''>('');
  const [collectedBy, setCollectedBy] = useState('');
  const [collectedAt, setCollectedAt] = useState(() => cairoDateTimeInputValue());
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [summaryError, setSummaryError] = useState('');
  const [requestError, setRequestError] = useState('');
  const [pendingCompletion, setPendingCompletion] = useState<Pickup | null>(null);
  const [success, setSuccess] = useState<CollectionSuccess | null>(null);
  const [completionError, setCompletionError] = useState(false);
  const summaryRef = useRef<HTMLDivElement>(null);
  const pendingRef = useRef(false);
  const queryClient = useQueryClient();
  const customerQuery = useAdminCustomer(pickup.customerId);
  const subscriptionQuery = useAdminCustomerSubscription(pickup.customerId);
  const pickupsQuery = useAdminPickups();
  const plansQuery = usePlans();
  const collectMutation = useCollectAdminPickup();
  const completeMutation = useCompleteAdminPickup();
  const busy = collectMutation.isPending || completeMutation.isPending;

  useEffect(() => { if (summaryError) summaryRef.current?.focus(); }, [summaryError]);

  const customerPickups = useMemo(() => (pickupsQuery.data ?? []).filter(({ customerId }) => customerId === pickup.customerId), [pickupsQuery.data, pickup.customerId]);
  const subscription = subscriptionQuery.data;
  const packageInfo = plansQuery.data?.find((plan) => plan.code === pickup.packageId) as PackageDTO | undefined;
  const currentUsage = usageForPeriod(customerPickups, subscription);
  const actualTotal = rows.reduce((sum, row) => sum + (Number(row.actualKg) > 0 ? Number(row.actualKg) : 0), 0);
  const estimatedTotal = rows.reduce((sum, row) => sum + row.estimatedKg, 0);
  const projectedUsage = currentUsage + actualTotal;
  const overageKg = packageInfo ? Math.max(0, projectedUsage - packageInfo.includedKgPerMonth) : 0;
  const availableStreams = WASTE_TYPES.filter((stream) => !rows.some((row) => row.wasteType === stream));
  const metadataError = customerQuery.isError || subscriptionQuery.isError || pickupsQuery.isError || plansQuery.isError;
  const metadataLoading = customerQuery.isLoading || subscriptionQuery.isLoading || pickupsQuery.isLoading || plansQuery.isLoading;

  const loadManifest = async (completed: Pickup) => {
    const manifests = await queryClient.fetchQuery({ queryKey: queryKeys.admin.manifests, queryFn: getAdminManifests });
    const manifest = manifests.find(({ pickupId }) => pickupId === completed.id);
    if (!manifest) throw new Error('The collection manifest was not returned by the API.');
    setSuccess({ manifest, totalKg: manifest.totalKg });
    setPendingCompletion(null);
    setCompletionError(false);
  };

  const finishPickup = async (collectedPickup: Pickup) => {
    setPendingCompletion(collectedPickup);
    setCompletionError(false);
    try {
      const completed = await completeMutation.mutateAsync({ id: collectedPickup.id, input: {} });
      setPendingCompletion(completed);
      await loadManifest(completed);
    } catch {
      setCompletionError(true);
    }
  };

  const validate = (): boolean => {
    const errors: Record<string, string> = {};
    rows.forEach(({ wasteType, actualKg }) => {
      const value = actualKg.trim() ? Number(actualKg) : NaN;
      if (!Number.isFinite(value) || value <= 0) errors[wasteType] = t('adminCollectionMissingWeight');
      else if (value > 5000) errors[wasteType] = t('adminCollectionWeightTooHigh');
    });
    if (rows.length === 0) errors.rows = t('adminCollectionValidationSummary');
    const collectionIso = cairoDateTimeToIso(collectedAt);
    if (!collectionIso) errors.collectedAt = t('adminCollectionDateRequired');
    else if (Date.parse(collectionIso) > Date.now()) errors.collectedAt = t('adminCollectionDateFuture');
    setFieldErrors(errors);
    const invalid = Object.keys(errors).length > 0;
    setSummaryError(invalid ? t('adminCollectionValidationSummary') : '');
    return !invalid;
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pendingRef.current || busy || !validate()) return;
    pendingRef.current = true;
    setRequestError('');
    try {
      const collected = await collectMutation.mutateAsync({ id: pickup.id, input: {
        items: rows.map(({ wasteType, actualKg }) => ({ wasteType, actualKg: Number(actualKg) })),
        collectedAt: cairoDateTimeToIso(collectedAt)!,
        ...(collectedBy.trim() ? { collectedBy: collectedBy.trim() } : {}),
      } });
      await finishPickup(collected);
    } catch (error) {
      setRequestError(errorForCollection(error));
    } finally {
      pendingRef.current = false;
    }
  };

  const retryCompletion = () => {
    if (!pendingCompletion) return;
    if (pendingCompletion.status === 'completed') void loadManifest(pendingCompletion).catch(() => setCompletionError(true));
    else void finishPickup(pendingCompletion);
  };
  const resetAndClose = () => { if (!busy) onOpenChange(false); };

  return <Modal
    open
    onOpenChange={(open) => { if (!open && busy) return; onOpenChange(open); }}
    title={success ? t('adminCollectionSuccessTitle') : t('adminCollectionTitle')}
    description={success ? t('adminCollectionSuccessDescription') : `${pickup.number} · ${customerQuery.data?.facilityName ?? ''}`}
    className="max-w-none w-[min(40rem,calc(100vw-2rem))] p-5 sm:p-6"
    footer={success ? <div className="flex flex-wrap justify-end gap-3">
      <Button type="button" variant="outline" onClick={() => { resetAndClose(); onBackToPickups(); }}>{t('adminCollectionBackToPickups')}</Button>
      <Button type="button" onClick={() => { const number = success.manifest.manifestNumber; onOpenChange(false); onViewManifest(number); }}>{t('adminCollectionViewManifest')}</Button>
    </div> : <div className="flex flex-wrap justify-end gap-3">
      <Button type="button" variant="outline" disabled={busy} onClick={resetAndClose}>{t('modalClose')}</Button>
      <Button type="submit" form="admin-record-collection" disabled={busy || Boolean(pendingCompletion) || metadataLoading || metadataError} loading={busy}>
        {completeMutation.isPending ? t('adminCollectionCompleting') : t('adminCollectionSubmit')}
      </Button>
    </div>}
  >
    {success ? <div className="grid gap-5">
      <div className="rounded-2xl border border-mist-100 bg-white-50 p-5">
        <p className="font-mono text-[10px] font-medium uppercase tracking-wider text-slate-500">{t('adminCollectionManifestNumber')}</p>
        <p className="mt-2 font-mono text-xl font-semibold text-ink-900">{success.manifest.manifestNumber}</p>
        <p className="mt-3 text-sm text-slate-500">{t('adminCollectionTotalWeight')}: <strong className="font-mono text-ink-900">{formatKg(success.totalKg)}</strong></p>
      </div>
      <p role="status" className="text-sm leading-6 text-ink-900">{t('adminCollectionSuccessDescription')}</p>
    </div> : <form id="admin-record-collection" onSubmit={(event) => void handleSubmit(event)} className="grid min-w-0 gap-5">
      {metadataError && <div role="alert" className="rounded-xl border border-status-missed/40 bg-status-missed/10 p-3 text-sm text-ink-900">
        {t('adminCreatePickupLoadError')} <Button type="button" size="sm" variant="outline" onClick={() => { void Promise.all([customerQuery.refetch(), subscriptionQuery.refetch(), pickupsQuery.refetch(), plansQuery.refetch()]); }}>{t('adminManifestTryAgain')}</Button>
      </div>}
      {summaryError && <div ref={summaryRef} tabIndex={-1} role="alert" aria-label={t('adminCollectionValidationSummary')} className="rounded-xl border border-status-missed/40 bg-status-missed/10 p-3 text-sm text-ink-900">{summaryError}</div>}
      {requestError && <div role="alert" className="rounded-xl border border-status-missed/40 bg-status-missed/10 p-3 text-sm text-ink-900">{requestError}</div>}
      {completionError && <div role="alert" className="grid gap-2 rounded-xl border border-status-missed/40 bg-status-missed/10 p-3 text-sm text-ink-900">
        <p>{t(pendingCompletion?.status === 'completed' ? 'adminCollectionManifestLoadError' : 'adminCollectionPartialError')}</p>
        <Button type="button" size="sm" variant="outline" disabled={busy} loading={completeMutation.isPending} onClick={retryCompletion}>{t(pendingCompletion?.status === 'completed' ? 'adminCollectionRetryManifest' : 'adminCollectionRetryCompletion')}</Button>
      </div>}

      <div className="grid min-w-0 gap-3">
        <div className="grid grid-cols-[minmax(0,1fr)_5.5rem_7.5rem_2.75rem] gap-2 border-b border-mist-100 pb-2 font-mono text-[9px] font-medium uppercase tracking-wide text-slate-500 sm:grid-cols-[minmax(0,1fr)_6rem_8rem_2.75rem]">
          <span>{t('adminCollectionStream')}</span><span>{t('adminCollectionEstimated')}</span><span>{t('adminCollectionActual')}</span><span className="sr-only">{t('adminPickupColumnActions')}</span>
        </div>
        {rows.map((row) => {
          const inputId = `collection-actual-${row.wasteType}`;
          const errorId = `${inputId}-error`;
          const value = Number(row.actualKg);
          const hasValue = row.actualKg.trim() !== '' && Number.isFinite(value);
          const difference = hasValue ? value - row.estimatedKg : null;
          return <div key={row.wasteType} className="grid min-w-0 grid-cols-[minmax(0,1fr)_5.5rem_7.5rem_2.75rem] items-center gap-2 border-b border-mist-100 pb-3 sm:grid-cols-[minmax(0,1fr)_6rem_8rem_2.75rem]">
            <div className="min-w-0"><StreamChip stream={row.wasteType} /><label htmlFor={inputId} className="sr-only">{t('adminCollectionActualLabel').replace('{stream}', t(wasteLabels[row.wasteType]))}</label></div>
            <span className="font-mono text-xs tabular-nums text-ink-900">{formatKg(row.estimatedKg)}</span>
            <div className="min-w-0">
              <input id={inputId} type="number" inputMode="decimal" min="0" max="5000" step="0.1" value={row.actualKg} aria-invalid={Boolean(fieldErrors[row.wasteType]) || undefined} aria-describedby={fieldErrors[row.wasteType] ? errorId : undefined} onChange={(event) => { const actualKg = event.target.value; setRows((current) => current.map((entry) => entry.wasteType === row.wasteType ? { ...entry, actualKg } : entry)); setFieldErrors((current) => { const next = { ...current }; delete next[row.wasteType]; return next; }); setSummaryError(''); }} className="min-h-11 w-full rounded-xl border border-mist-100 px-2 text-sm text-ink-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500" />
              {fieldErrors[row.wasteType] && <span id={errorId} className="sr-only">{fieldErrors[row.wasteType]}</span>}
            </div>
            <button type="button" aria-label={`${t('adminPickupRemoveStream')} ${t(wasteLabels[row.wasteType])}`} onClick={() => { setRows((current) => current.filter((entry) => entry.wasteType !== row.wasteType)); setFieldErrors((current) => { const next = { ...current }; delete next[row.wasteType]; return next; }); setSummaryError(''); }} className="grid min-h-11 min-w-11 place-items-center rounded-xl text-slate-500 hover:bg-mist-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500"><FontAwesomeIcon icon={faTrashCan} aria-hidden="true" /></button>
            {difference !== null && <p aria-live="polite" className="col-start-3 text-right font-mono text-[10px] tabular-nums text-slate-500">{t('adminCollectionDifference')}: {difference > 0 ? '+' : ''}{formatKg(difference)}</p>}
          </div>;
        })}
      </div>

      <div className="grid min-w-0 gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
        <label htmlFor="collection-add-stream" className="sr-only">{t('adminCollectionChooseStream')}</label>
        <select id="collection-add-stream" value={streamToAdd} onChange={(event) => setStreamToAdd(event.target.value as WasteType | '')} disabled={availableStreams.length === 0} className="min-h-11 min-w-0 rounded-xl border border-mist-100 bg-white px-3 text-sm text-ink-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500">
          <option value="">{t('adminCollectionChooseStream')}</option>
          {availableStreams.map((stream) => <option key={stream} value={stream}>{t(wasteLabels[stream])}</option>)}
        </select>
        <Button type="button" variant="outline" disabled={!streamToAdd} onClick={() => { if (!streamToAdd) return; setRows((current) => [...current, { wasteType: streamToAdd, estimatedKg: 0, actualKg: '' }]); setStreamToAdd(''); }}>{t('adminCollectionAddStream')}</Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="grid min-w-0 gap-1.5 text-sm font-semibold text-ink-900" htmlFor="collection-collected-by">{t('adminCollectionCollectedBy')}
          <input id="collection-collected-by" value={collectedBy} maxLength={120} onChange={(event) => setCollectedBy(event.target.value)} placeholder={t('adminCollectionCollectedByPlaceholder')} className="min-h-11 min-w-0 rounded-xl border border-mist-100 px-3 font-normal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500" />
        </label>
        <label className="grid min-w-0 gap-1.5 text-sm font-semibold text-ink-900" htmlFor="collection-date-time">{t('adminCollectionDateTime')}
          <input id="collection-date-time" type="datetime-local" value={collectedAt} max={cairoDateTimeInputValue()} aria-invalid={Boolean(fieldErrors.collectedAt) || undefined} aria-describedby={fieldErrors.collectedAt ? 'collection-date-time-error' : undefined} onChange={(event) => { setCollectedAt(event.target.value); setFieldErrors((current) => { const next = { ...current }; delete next.collectedAt; return next; }); setSummaryError(''); }} className="min-h-11 min-w-0 rounded-xl border border-mist-100 px-3 font-normal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500" />
          {fieldErrors.collectedAt && <span id="collection-date-time-error" className="text-xs font-normal text-status-missed">{fieldErrors.collectedAt}</span>}
        </label>
      </div>

      <div aria-live="polite" className="grid gap-3 rounded-2xl border border-mist-100 bg-white-50 p-4">
        <div className="flex flex-wrap justify-between gap-3 text-sm"><span>{t('adminCollectionTotalActual')}: <strong className="font-mono text-ink-900">{formatKg(actualTotal)}</strong></span><span>{t('adminCollectionTotalEstimated')}: <strong className="font-mono text-ink-900">{formatKg(estimatedTotal)}</strong></span></div>
        {packageInfo && <div className="grid gap-1 text-sm text-ink-900">
          <p>{t('adminCollectionUsage').replace('{used}', formatKg(projectedUsage)).replace('{included}', formatKg(packageInfo.includedKgPerMonth))}</p>
          {overageKg > 0 && <p>{t('adminCollectionOverage').replace('{kg}', formatKg(overageKg)).replace('{amount}', formatMoneyPiasters(egpToPiasters(estimatedOverage(projectedUsage, packageInfo))))}</p>}
        </div>}
      </div>
      <p className="text-sm leading-6 text-slate-500">{t('adminCollectionImmutable')}</p>
    </form>}
  </Modal>;
}
