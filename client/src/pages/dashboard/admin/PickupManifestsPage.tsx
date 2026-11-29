import { useMemo, useState } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faCopy, faEye, faPlus } from '@fortawesome/free-solid-svg-icons';
import { Link, Outlet, useLocation, useSearchParams } from 'react-router-dom';
import { Button } from '../../../components/ui/Button';
import { Card, DashboardSkeleton, PageHeader, ResponsiveTable } from '../../../components/dashboard';
import { EmptyState } from '../../../components/ui/EmptyState';
import { ErrorState } from '../../../components/dashboard/ErrorState';
import { useToast } from '../../../components/ui/Toast';
import { useAdminCustomers, useAdminManifests, useAdminPickups } from '../../../hooks/useAdminPickups';
import { cairoMonthRange, todayInCairo } from '../../../lib/admin/pickups';
import { addCalendarDays } from '../../../lib/calendar';
import { formatCustomerDate, formatKg } from '../../../lib/customer/format';
import { copyText } from '../../../lib/copyText';
import { t } from '../../../lib/i18n';
import { CreatePickupDrawer } from './CreatePickupDrawer';

type IssuedRange = 'month' | '7days' | 'all';
interface ManifestRow { manifest: import('@medwaste/shared').Manifest; facilityName: string; city: string; pickupNumber: string; }

function forceState(search: string): 'loading' | 'empty' | 'error' | null {
  if (import.meta.env.VITE_USE_MOCK !== 'true') return null;
  const state = new URLSearchParams(search).get('state');
  return state === 'loading' || state === 'empty' || state === 'error' ? state : null;
}

function validRange(value: string | null): IssuedRange {
  return value === '7days' || value === 'all' ? value : 'month';
}

function isInRange(value: string, range: IssuedRange, now = new Date()): boolean {
  if (range === 'all') return true;
  const date = todayInCairo(new Date(value));
  if (range === 'month') {
    const { start, endExclusive } = cairoMonthRange(now);
    return date >= start && date < endExclusive;
  }
  const today = todayInCairo(now);
  return date >= addCalendarDays(today, -6) && date <= today;
}

function manifestUrl(number: string, search: string): string {
  return `/admin/pickups/manifests/${encodeURIComponent(number)}${search}`;
}

function ManifestMobileCard({ row, search, onCopy }: { row: ManifestRow; search: string; onCopy: (code: string) => void }) {
  const { manifest } = row;
  return <div className="grid min-w-0 gap-3">
    <div className="flex min-w-0 items-start justify-between gap-3"><Link to={manifestUrl(manifest.manifestNumber, search)} className="min-h-11 min-w-0 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500"><span className="block break-all font-mono text-xs font-semibold text-ink-900">{manifest.manifestNumber}</span><span className="mt-1 block text-xs text-slate-500">{formatCustomerDate(manifest.collectedAt)}</span></Link><Link to={manifestUrl(manifest.manifestNumber, search)} aria-label={`${t('adminManifestView')} ${manifest.manifestNumber}`} className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-teal-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500"><FontAwesomeIcon icon={faEye} aria-hidden="true" /></Link></div>
    <dl className="grid min-w-0 gap-2 text-sm">
      <div><dt className="font-mono text-[9px] uppercase tracking-wider text-slate-500">{t('adminManifestColumnPickup')}</dt><dd><Link to={`/admin/pickups/${encodeURIComponent(row.manifest.pickupId)}`} className="text-teal-700 underline">{row.pickupNumber}</Link></dd></div>
      <div><dt className="font-mono text-[9px] uppercase tracking-wider text-slate-500">{t('adminManifestColumnFacility')}</dt><dd className="break-words text-ink-900">{row.facilityName} · {row.city}</dd></div>
      <div className="flex min-w-0 items-center justify-between gap-2"><div className="min-w-0"><dt className="font-mono text-[9px] uppercase tracking-wider text-slate-500">{t('adminManifestColumnWeight')}</dt><dd className="font-mono text-xs text-ink-900">{formatKg(manifest.totalKg)}</dd></div><div className="min-w-0 text-right"><dt className="font-mono text-[9px] uppercase tracking-wider text-slate-500">{t('adminManifestColumnCode')}</dt><dd className="flex min-w-0 items-center justify-end gap-1"><code className="max-w-[12rem] break-all font-mono text-[10px] text-ink-900">{manifest.verifyCode}</code><button type="button" aria-label={t('adminManifestCopyCode').replace('{code}', manifest.verifyCode)} onClick={() => onCopy(manifest.verifyCode)} className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-teal-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500"><FontAwesomeIcon icon={faCopy} aria-hidden="true" /></button></dd></div></div>
    </dl>
  </div>;
}

export function AdminPickupManifestsPage() {
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const [createOpen, setCreateOpen] = useState(false);
  const toast = useToast();
  const manifestsQuery = useAdminManifests();
  const customersQuery = useAdminCustomers();
  const pickupsQuery = useAdminPickups();
  const forced = forceState(location.search);
  const query = searchParams.get('q')?.trim() ?? '';
  const range = validRange(searchParams.get('range'));
  const pageValue = Number(searchParams.get('page'));
  const requestedPage = Number.isSafeInteger(pageValue) && pageValue > 0 ? pageValue : 1;
  const customers = customersQuery.data ?? [];
  const pickups = pickupsQuery.data ?? [];
  const allRows = useMemo<ManifestRow[]>(() => (manifestsQuery.data ?? []).map((manifest) => {
    const customer = customers.find(({ id }) => id === manifest.customerId);
    const pickup = pickups.find(({ id }) => id === manifest.pickupId);
    return { manifest, facilityName: customer?.facilityName ?? t('adminPickupNoCustomer'), city: customer?.city ?? '', pickupNumber: pickup?.number ?? manifest.pickupId };
  }).sort((left, right) => right.manifest.collectedAt.localeCompare(left.manifest.collectedAt) || right.manifest.manifestNumber.localeCompare(left.manifest.manifestNumber)), [manifestsQuery.data, customers, pickups]);
  const filteredRows = useMemo(() => {
    const normalized = query.toLocaleLowerCase('en');
    return allRows.filter(({ manifest }) => isInRange(manifest.collectedAt, range)
      && (!normalized || `${manifest.manifestNumber} ${manifest.verifyCode}`.toLocaleLowerCase('en').includes(normalized)));
  }, [allRows, query, range]);
  const pageCount = Math.max(1, Math.ceil(filteredRows.length / 12));
  const page = Math.min(requestedPage, pageCount);
  const pageRows = filteredRows.slice((page - 1) * 12, page * 12);
  const forcedEmpty = forced === 'empty';
  const visibleRows = forcedEmpty ? [] : pageRows;
  const loading = forced === 'loading' || (forced !== 'error' && !forcedEmpty && (manifestsQuery.isLoading || customersQuery.isLoading || pickupsQuery.isLoading));
  const error = forced === 'error' || manifestsQuery.isError || customersQuery.isError || pickupsQuery.isError;
  const retry = () => { void Promise.all([manifestsQuery.refetch(), customersQuery.refetch(), pickupsQuery.refetch()]); };

  const updateParams = (values: { q?: string; range?: IssuedRange; page?: number }) => {
    const params = new URLSearchParams(searchParams);
    if (values.q !== undefined) { if (values.q.trim()) params.set('q', values.q); else params.delete('q'); }
    if (values.range !== undefined) params.set('range', values.range);
    if (values.page !== undefined) { if (values.page > 1) params.set('page', String(values.page)); else params.delete('page'); }
    setSearchParams(params, { replace: true });
  };

  const copyCode = async (code: string) => {
    try { await copyText(code); toast.success(t('adminManifestCopied')); }
    catch { toast.error(t('adminManifestCopyFailed')); }
  };

  const columns = [
    { key: 'manifest', label: t('adminManifestColumnNumber'), render: (row: ManifestRow) => <Link to={manifestUrl(row.manifest.manifestNumber, location.search)} className="inline-grid min-h-11 content-center rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500"><span className="break-all font-mono text-xs font-semibold text-ink-900">{row.manifest.manifestNumber}</span><span className="mt-1 text-xs text-slate-500">{formatCustomerDate(row.manifest.collectedAt)}</span></Link> },
    { key: 'pickup', label: t('adminManifestColumnPickup'), render: (row: ManifestRow) => <Link to={`/admin/pickups/${encodeURIComponent(row.manifest.pickupId)}`} className="inline-flex min-h-11 items-center rounded-md font-mono text-xs font-semibold text-teal-700 underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500">{row.pickupNumber}</Link> },
    { key: 'facility', label: t('adminManifestColumnFacility'), render: (row: ManifestRow) => <span className="grid min-w-0 gap-1"><span className="break-words font-medium text-ink-900">{row.facilityName}</span><span className="text-xs text-slate-500">{row.city}</span></span> },
    { key: 'issued', label: t('adminManifestColumnIssued'), render: (row: ManifestRow) => <span className="text-sm">{formatCustomerDate(row.manifest.collectedAt)}</span> },
    { key: 'weight', label: t('adminManifestColumnWeight'), render: (row: ManifestRow) => <span className="font-mono text-xs tabular-nums">{formatKg(row.manifest.totalKg)}</span> },
    { key: 'code', label: t('adminManifestColumnCode'), render: (row: ManifestRow) => <span className="grid min-w-0 justify-items-start gap-1"><code className="max-w-full break-all font-mono text-[10px] text-ink-900">{row.manifest.verifyCode}</code><button type="button" aria-label={t('adminManifestCopyCode').replace('{code}', row.manifest.verifyCode)} onClick={() => void copyCode(row.manifest.verifyCode)} className="inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-xs font-semibold text-teal-700 hover:bg-mist-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500"><FontAwesomeIcon icon={faCopy} aria-hidden="true" />{t('adminPickupCopyCode')}</button></span> },
    { key: 'actions', label: t('adminManifestColumnActions'), render: (row: ManifestRow) => <Link to={manifestUrl(row.manifest.manifestNumber, location.search)} aria-label={`${t('adminManifestView')} ${row.manifest.manifestNumber}`} className="inline-flex min-h-11 items-center gap-2 rounded-xl px-3 font-semibold text-teal-700 hover:bg-mist-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500"><FontAwesomeIcon icon={faEye} aria-hidden="true" />{t('adminManifestView')}</Link> },
  ] as const;

  return <div className="grid min-w-0 gap-5 sm:gap-6">
    <PageHeader title={t('adminManifestTitle')} subtitle={t('adminManifestDescription')} showTitle={false} />
    <nav aria-label={t('adminPickupSegmentLabel')} className="flex flex-wrap items-center justify-between gap-3">
      <div className="inline-flex gap-1 rounded-full border border-mist-100 bg-white p-1">
        <Link to="/admin/pickups" className="inline-flex min-h-10 items-center rounded-full px-4 text-sm font-semibold text-ink-900 hover:bg-mist-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500">{t('adminPickupsTitle')}</Link>
        <Link to="/admin/pickups/manifests" aria-current="page" className="inline-flex min-h-10 items-center rounded-full bg-ink-900 px-4 text-sm font-semibold text-white">{t('adminPickupsManifests')}</Link>
      </div>
      <Button type="button" leadingIcon={faPlus} onClick={() => setCreateOpen(true)}>{t('adminPickupsCreate')}</Button>
    </nav>

    {loading ? <Card><DashboardSkeleton variant="table" label={t('adminManifestLoading')} /></Card>
      : error ? <ErrorState title={t('adminManifestErrorTitle')} description={t('adminManifestErrorDescription')} retryLabel={t('adminManifestTryAgain')} onRetry={retry} />
        : <Card className="grid min-w-0 gap-4 p-4 sm:p-5">
          <div className="grid min-w-0 gap-3 md:grid-cols-[minmax(0,1fr)_13rem]">
            <label className="grid min-w-0 gap-1.5 text-sm font-semibold text-ink-900" htmlFor="admin-manifest-search">{t('adminManifestSearch')}
              <input id="admin-manifest-search" type="search" value={query} onChange={(event) => updateParams({ q: event.target.value, page: 1 })} placeholder={t('adminManifestSearch')} className="min-h-11 min-w-0 rounded-xl border border-mist-100 px-3 font-normal placeholder:text-slate-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500" />
            </label>
            <label className="grid gap-1.5 text-sm font-semibold text-ink-900" htmlFor="admin-manifest-range">{t('adminManifestIssuedFilter')}
              <select id="admin-manifest-range" value={range} onChange={(event) => updateParams({ range: event.target.value as IssuedRange, page: 1 })} className="min-h-11 rounded-xl border border-mist-100 bg-white px-3 font-normal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500">
                <option value="month">{t('adminManifestThisMonth')}</option><option value="7days">{t('adminManifestLast7Days')}</option><option value="all">{t('adminManifestAllTime')}</option>
              </select>
            </label>
          </div>
          {visibleRows.length === 0 ? <EmptyState headingLevel={2} title={allRows.length === 0 || forcedEmpty ? t('adminManifestEmptyTitle') : t('adminManifestNoResultsTitle')} description={allRows.length === 0 || forcedEmpty ? t('adminManifestEmptyDescription') : t('adminManifestNoResultsDescription')} action={allRows.length > 0 && !forcedEmpty ? <Button type="button" variant="outline" onClick={() => { setSearchParams(new URLSearchParams([['range', 'month']]), { replace: true }); }}>{t('adminManifestClearFilters')}</Button> : undefined} />
            : <ResponsiveTable caption={t('adminManifestTitle')} columns={columns} rows={visibleRows} rowKey={({ manifest }) => manifest.id} rowLabel={({ manifest }) => `${t('adminManifestColumnNumber')} ${manifest.manifestNumber}`} mobileRender={(row) => <ManifestMobileCard row={row} search={location.search} onCopy={(code) => void copyCode(code)} />} footer={<div className="flex flex-wrap items-center justify-between gap-3 px-1 py-3">
              <p aria-live="polite" className="font-mono text-xs text-slate-500">{t('adminManifestShowing').replace('{start}', String((page - 1) * 12 + 1)).replace('{end}', String(Math.min(page * 12, filteredRows.length))).replace('{total}', String(filteredRows.length))}</p>
              <div className="flex min-w-0 items-center gap-2"><Button type="button" variant="outline" size="sm" disabled={page <= 1} onClick={() => updateParams({ page: page - 1 })}>{t('adminManifestPrevious')}</Button><span className="min-w-24 text-center font-mono text-[10px] text-slate-500">{t('adminManifestPage').replace('{page}', String(page)).replace('{pages}', String(pageCount))}</span><Button type="button" variant="outline" size="sm" disabled={page >= pageCount} onClick={() => updateParams({ page: page + 1 })}>{t('adminManifestNext')}</Button></div>
            </div>} />}
        </Card>}
    {createOpen && <CreatePickupDrawer onOpenChange={setCreateOpen} onCreated={() => setCreateOpen(false)} />}
    <Outlet />
  </div>;
}
