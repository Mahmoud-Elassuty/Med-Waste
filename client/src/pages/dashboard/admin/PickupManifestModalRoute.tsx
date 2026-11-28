import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faCopy } from '@fortawesome/free-solid-svg-icons';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import type { TranslationKey } from '../../../lib/i18n';
import type { WasteType } from '@medwaste/shared';
import { Button } from '../../../components/ui/Button';
import { ManifestPdfButton } from '../../../components/dashboard/ManifestPdfButton';
import { EmptyState } from '../../../components/ui/EmptyState';
import { Modal } from '../../../components/ui/Modal';
import { useToast } from '../../../components/ui/Toast';
import { Card, DashboardSkeleton, ErrorState, ResponsiveTable, StreamChip } from '../../../components/dashboard';
import { useAdminCustomers, useAdminManifests, useAdminPickups } from '../../../hooks/useAdminPickups';
import { formatCustomerDate, formatKg } from '../../../lib/customer/format';
import { copyText } from '../../../lib/copyText';
import { t } from '../../../lib/i18n';
import { manifestQrUrl } from '../../../lib/api';

const wasteLabels: Record<WasteType, TranslationKey> = {
  infectious: 'wasteInfectious', sharps: 'wasteSharps', pathological: 'wastePathological',
  pharmaceutical: 'wastePharmaceutical', chemical: 'wasteChemical', general: 'wasteGeneral',
};
const mockMode = import.meta.env.VITE_USE_MOCK === 'true' || (import.meta.env.DEV && import.meta.env.VITE_USE_MOCK !== 'false');

export function PickupManifestModalRoute() {
  const { number = '' } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const toast = useToast();
  const manifestsQuery = useAdminManifests();
  const pickupsQuery = useAdminPickups();
  const customersQuery = useAdminCustomers();
  const manifest = manifestsQuery.data?.find(({ manifestNumber }) => manifestNumber === number);
  const pickup = manifest && pickupsQuery.data?.find(({ id }) => id === manifest.pickupId);
  const customer = manifest && customersQuery.data?.find(({ id }) => id === manifest.customerId);
  const retry = () => { void Promise.all([manifestsQuery.refetch(), pickupsQuery.refetch(), customersQuery.refetch()]); };
  const close = () => navigate({ pathname: '/admin/pickups/manifests', search: location.search }, { replace: true });
  const copyCode = async () => {
    if (!manifest) return;
    try { await copyText(manifest.verifyCode); toast.success(t('adminManifestCopied')); }
    catch { toast.error(t('adminManifestCopyFailed')); }
  };

  let content;
  if (manifestsQuery.isLoading || pickupsQuery.isLoading || customersQuery.isLoading) content = <DashboardSkeleton variant="overview" label={t('adminManifestModalLoading')} />;
  else if (manifestsQuery.isError || pickupsQuery.isError || customersQuery.isError) content = <ErrorState title={t('adminManifestErrorTitle')} description={t('adminManifestErrorDescription')} retryLabel={t('adminManifestTryAgain')} onRetry={retry} />;
  else if (!manifest) content = <EmptyState headingLevel={3} title={t('adminManifestNotFoundTitle')} description={t('adminManifestNotFoundDescription')} action={<Button type="button" onClick={close}>{t('adminManifestClose')}</Button>} />;
  else {
    const columns = [
      { key: 'stream', label: t('adminCollectionStream'), render: (item: typeof manifest.items[number]) => <StreamChip stream={item.wasteType} /> },
      { key: 'actual', label: t('adminManifestRecordedWeight'), render: (item: typeof manifest.items[number]) => <span className="font-mono text-xs tabular-nums">{formatKg(item.actualKg)}</span> },
    ] as const;
    content = <div className="grid min-w-0 gap-5">
      <div className="grid grid-cols-1 gap-3 rounded-2xl border border-mist-100 bg-white-50 p-4 sm:grid-cols-2">
        <div><p className="font-mono text-[9px] uppercase tracking-wider text-slate-500">{t('adminManifestColumnIssued')}</p><p className="mt-1 text-sm font-medium text-ink-900">{formatCustomerDate(manifest.collectedAt)}</p></div>
        <div><p className="font-mono text-[9px] uppercase tracking-wider text-slate-500">{t('adminManifestIssuedBy')}</p><p className="mt-1 text-sm font-medium text-ink-900">{manifest.collectedBy || t('adminManifestIssuer')}</p></div>
        <div><p className="font-mono text-[9px] uppercase tracking-wider text-slate-500">{t('adminManifestFacility')}</p><p className="mt-1 break-words text-sm font-medium text-ink-900">{customer?.facilityName ?? t('adminPickupNoCustomer')} · {customer?.city ?? ''}</p></div>
        <div><p className="font-mono text-[9px] uppercase tracking-wider text-slate-500">{t('adminManifestPickup')}</p><Link to={`/admin/pickups/${encodeURIComponent(manifest.pickupId)}`} className="mt-1 inline-flex min-h-11 items-center rounded-md font-mono text-xs font-semibold text-teal-700 underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500">{pickup?.number ?? manifest.pickupId}</Link></div>
      </div>

      <section className="grid min-w-0 gap-3" aria-labelledby="admin-manifest-items-heading">
        <h3 id="admin-manifest-items-heading" className="font-display text-lg font-semibold text-ink-900">{t('adminManifestItems')}</h3>
        <Card className="min-w-0 p-3 sm:p-4"><ResponsiveTable caption={t('adminManifestItems')} columns={columns} rows={manifest.items} rowKey={({ id }) => id} rowLabel={({ wasteType }) => t(wasteLabels[wasteType])} footer={<div className="flex flex-wrap justify-between gap-3"><span className="font-semibold text-ink-900">{t('adminManifestTotal')}</span><strong className="font-mono text-ink-900">{formatKg(manifest.totalKg)}</strong></div>} /></Card>
      </section>

      <section className="grid min-w-0 gap-2 rounded-2xl border border-mist-100 p-4" aria-labelledby="admin-manifest-code-heading">
        <h3 id="admin-manifest-code-heading" className="text-sm font-semibold text-ink-900">{t('adminPickupVerificationCode')}</h3>
        <div className="flex min-w-0 flex-wrap items-center gap-2"><code className="min-w-0 break-all font-mono text-sm text-ink-900">{manifest.verifyCode}</code><button type="button" aria-label={t('adminManifestCopyCode').replace('{code}', manifest.verifyCode)} onClick={() => void copyCode()} className="inline-flex min-h-11 items-center gap-2 rounded-xl px-3 text-xs font-semibold text-teal-700 hover:bg-mist-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500"><FontAwesomeIcon icon={faCopy} aria-hidden="true" />{t('adminPickupCopyCode')}</button></div>
        <Link to={`/verify/${encodeURIComponent(manifest.verifyCode)}`} className="inline-flex min-h-11 w-fit items-center rounded-md text-sm font-semibold text-teal-700 underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500">{t('adminManifestOpenVerification')}</Link>
      </section>

      <div className="grid min-h-32 place-items-center rounded-2xl border border-mist-100 bg-white-50 p-4">{mockMode ? t('adminManifestQrPlaceholder') : <img src={manifestQrUrl(manifest.verifyCode)} alt={`QR code for ${manifest.manifestNumber}`} width={160} height={160} />}</div>
      <ManifestPdfButton number={manifest.manifestNumber} role="admin" label={t('adminPickupDownloadPdf')} />
    </div>;
  }

  return <Modal open onOpenChange={(open) => { if (!open) close(); }} title={manifest?.manifestNumber ?? number} description={t('adminManifestModalTitle')} className="max-w-none w-[min(54rem,calc(100vw-2rem))]">
    {content}
  </Modal>;
}
