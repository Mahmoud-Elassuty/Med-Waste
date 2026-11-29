import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faArrowRight, faDownload, faFilter } from '@fortawesome/free-solid-svg-icons';
import { RENEWAL_WINDOW_DAYS } from '@medwaste/shared';
import { Button } from '../../../components/ui/Button';
import { Drawer } from '../../../components/ui/Modal';
import { EmptyState } from '../../../components/ui/EmptyState';
import { useToast } from '../../../components/ui/Toast';
import { Card, DashboardSkeleton, ErrorState, PageHeader, ResponsiveTable, StatCard, StatusBadge, UsageMeter } from '../../../components/dashboard';
import { useAdminCustomerSubscriptions, useAdminCustomers, useAdminPickups, useAdminSettings } from '../../../hooks/useAdminPickups';
import { usePlans } from '../../../hooks/useCustomerData';
import {
  buildCustomerRows, customerRowsToCsv, filterCustomerRows, normalizeCustomerSearch, paginateCustomerRows,
  parseCustomerListState, sortCustomerRows, type AdminCustomerRow, type CustomerListState,
} from '../../../lib/admin/customers';
import { addCalendarDays } from '../../../lib/calendar';
import { formatCustomerDate, formatCustomerTimestamp } from '../../../lib/customer/format';
import { todayInCairo } from '../../../lib/date';
import { t } from '../../../lib/i18n';

function statusLabel(status: CustomerListState['status']) {
  switch (status) {
    case 'active': return t('customerStatusActive');
    case 'pending': return t('customerStatusPending');
    case 'expired': return t('customerStatusExpired');
    case 'cancelled': return t('customerStatusCancelled');
    case 'none': return t('adminCustomerStatusNone');
    default: return t('adminCustomerAllStatuses');
  }
}

function CustomerBadge({ status }: { status: Exclude<AdminCustomerRow['status'], ''> }) {
  if (status !== 'none') return <StatusBadge kind="subscription" status={status} />;
  return <span className="inline-flex min-h-7 items-center gap-2 rounded-full border border-mist-100 bg-white-50 px-3 py-1 text-xs font-semibold text-slate-500"><span aria-hidden="true" className="h-2 w-2 rounded-full bg-slate-500" />{t('adminCustomerStatusNone')}</span>;
}

function periodEndText(row: AdminCustomerRow): { text: string; classes: string; suffix?: string } {
  const periodEnd = row.subscription?.currentPeriodEnd;
  if (!periodEnd) return { text: t('adminCustomerNoDate'), classes: 'text-slate-500' };
  const endDate = todayInCairo(new Date(periodEnd));
  const today = todayInCairo();
  const text = formatCustomerDate(`${endDate}T00:00:00.000Z`);
  if (row.renewalDays !== null) {
    const suffix = row.renewalDays === 0 ? t('adminCustomerDaysToday') : row.renewalDays === 1 ? t('adminCustomerDaysOne') : t('adminCustomerDaysMany').replace('{count}', String(row.renewalDays));
    return { text, suffix, classes: 'font-semibold text-status-ontheway' };
  }
  return { text, classes: endDate < today ? 'font-semibold text-status-missed' : 'text-ink-900' };
}

function lastPickupDate(row: AdminCustomerRow): string {
  if (!row.lastPickup) return t('adminCustomerNoDate');
  const collection = row.lastPickup.statusHistory.filter(({ to }) => to === 'collected' || to === 'completed').at(-1)?.timestamp;
  return collection ? formatCustomerTimestamp(collection) : formatCustomerDate(`${row.lastPickup.scheduledDate}T00:00:00.000Z`);
}

function CustomerFilters({ state, plans, onChange, onPill, renewalWindowDays }: {
  state: CustomerListState;
  plans: readonly { code: string; name: string }[];
  renewalWindowDays: number;
  onChange: (change: Partial<CustomerListState>) => void;
  onPill: (pill: CustomerListState['pill']) => void;
}) {
  return <div className="grid min-w-0 gap-4">
    <label className="grid min-w-0 gap-1.5 text-xs font-semibold text-ink-900">
      {t('adminCustomerStatusFilter')}
      <select aria-label={t('adminCustomerStatusFilter')} value={state.status} onChange={(event) => onChange({ status: event.target.value as CustomerListState['status'] })} className="min-h-11 min-w-0 rounded-xl border border-mist-100 bg-white px-3 text-sm font-normal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500">
        <option value="">{t('adminCustomerAllStatuses')}</option>
        {(['active', 'pending', 'expired', 'cancelled', 'none'] as const).map((value) => <option key={value} value={value}>{statusLabel(value)}</option>)}
      </select>
    </label>
    <label className="grid min-w-0 gap-1.5 text-xs font-semibold text-ink-900">
      {t('adminCustomerPackageFilter')}
      <select aria-label={t('adminCustomerPackageFilter')} value={state.packageId} onChange={(event) => onChange({ packageId: event.target.value })} className="min-h-11 min-w-0 rounded-xl border border-mist-100 bg-white px-3 text-sm font-normal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500">
        <option value="">{t('adminCustomerAllPackages')}</option>
        {plans.map((plan) => <option key={plan.code} value={plan.code}>{plan.name}</option>)}
      </select>
    </label>
    <fieldset className="grid gap-2">
      <legend className="mb-2 font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-slate-500">{t('adminCustomerQuickViews')}</legend>
      <button type="button" aria-pressed={state.pill === 'pending'} onClick={() => onPill(state.pill === 'pending' ? '' : 'pending')} className={`min-h-11 rounded-xl border px-3 text-left text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500 ${state.pill === 'pending' ? 'border-teal-700 bg-mist-100 font-semibold text-ink-900' : 'border-mist-100 bg-white text-ink-900'}`}>{t('adminCustomerPendingPill')}</button>
      <button type="button" aria-pressed={state.pill === 'renewing'} onClick={() => onPill(state.pill === 'renewing' ? '' : 'renewing')} className={`min-h-11 rounded-xl border px-3 text-left text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500 ${state.pill === 'renewing' ? 'border-teal-700 bg-mist-100 font-semibold text-ink-900' : 'border-mist-100 bg-white text-ink-900'}`}>{t('adminCustomerRenewingPillDays').replace('{days}', String(renewalWindowDays))}</button>
    </fieldset>
  </div>;
}

function paginationFooter(page: ReturnType<typeof paginateCustomerRows<AdminCustomerRow>>, onPage: (page: number) => void) {
  return <div className="flex min-w-0 flex-wrap items-center justify-between gap-3 border-t border-mist-100 px-4 py-3 sm:px-5">
    <p aria-live="polite" className="font-mono text-xs tabular-nums text-slate-500">{t('adminCustomerShowing').replace('{start}', String(page.start)).replace('{end}', String(page.end)).replace('{total}', String(page.total))}</p>
    <div className="flex min-w-0 items-center gap-2"><Button type="button" variant="outline" size="sm" disabled={page.page <= 1} onClick={() => onPage(page.page - 1)}>{t('adminCustomerPrevious')}</Button><span className="min-w-24 text-center font-mono text-[10px] text-slate-500">{t('adminCustomerPage').replace('{page}', String(page.page)).replace('{pages}', String(page.pageCount))}</span><Button type="button" variant="outline" size="sm" disabled={page.page >= page.pageCount} onClick={() => onPage(page.page + 1)}>{t('adminCustomerNext')}</Button></div>
  </div>;
}

export function AdminCustomersPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);
  const toast = useToast();
  const customersQuery = useAdminCustomers();
  const plansQuery = usePlans();
  const pickupsQuery = useAdminPickups();
  const subscriptionsQuery = useAdminCustomerSubscriptions();
  const settingsQuery = useAdminSettings();
  const validPackageIds = plansQuery.data?.map(({ code }) => code);
  const state = parseCustomerListState(searchParams.toString(), validPackageIds);
  const subscriptions = subscriptionsQuery.data ?? [];
  const renewalWindowDays = settingsQuery.data?.renewalWindowDays ?? RENEWAL_WINDOW_DAYS;
  const rows = useMemo(() => buildCustomerRows(customersQuery.data ?? [], subscriptions, plansQuery.data ?? [], pickupsQuery.data ?? [], new Date(), renewalWindowDays), [customersQuery.data, subscriptions, plansQuery.data, pickupsQuery.data, renewalWindowDays]);
  const filteredRows = useMemo(() => sortCustomerRows(filterCustomerRows(rows, state), state.pill), [rows, state]);
  const page = useMemo(() => paginateCustomerRows(filteredRows, state.page), [filteredRows, state.page]);
  const forced = import.meta.env.VITE_USE_MOCK === 'true' ? searchParams.get('state') : null;
  const loading = forced === 'loading' || (forced !== 'error' && forced !== 'empty' && (customersQuery.isLoading || plansQuery.isLoading || pickupsQuery.isLoading || subscriptionsQuery.isLoading || settingsQuery.isLoading));
  const error = forced === 'error' || customersQuery.isError || plansQuery.isError || pickupsQuery.isError || subscriptionsQuery.isError || settingsQuery.isError;
  const pendingCount = rows.filter(({ status }) => status === 'pending').length;
  const renewingCount = rows.filter(({ renewalDays }) => renewalDays !== null).length;
  const hasFilters = Boolean(state.query || state.status || state.packageId || state.pill);
  const dateStart = formatCustomerDate(`${todayInCairo()}T00:00:00.000Z`);
  const dateEnd = formatCustomerDate(`${addCalendarDays(todayInCairo(), renewalWindowDays)}T00:00:00.000Z`);
  const renewingLabel = t('adminCustomerRenewingPillDays').replace('{days}', String(renewalWindowDays));
  const statusOptions: ReadonlyArray<{ key: Exclude<AdminCustomerRow['status'], ''>; label: string }> = [
    { key: 'active', label: t('customerStatusActive') }, { key: 'pending', label: t('customerStatusPending') },
    { key: 'expired', label: t('customerStatusExpired') }, { key: 'cancelled', label: t('customerStatusCancelled') }, { key: 'none', label: t('adminCustomerStatusNone') },
  ];

  const changeState = (change: Partial<CustomerListState>) => {
    const params = new URLSearchParams(searchParams);
    const next = { ...state, ...change };
    const set = (key: string, value: string | number) => value ? params.set(key, String(value)) : params.delete(key);
    set('q', next.query); set('status', next.status); set('package', next.packageId); set('pill', next.pill); set('page', next.page > 1 ? next.page : '');
    setSearchParams(normalizeCustomerSearch(params.toString(), validPackageIds), { replace: true });
  };
  const clearFilters = () => { changeState({ query: '', status: '', packageId: '', pill: '', page: 1 }); };
  const retry = () => { void Promise.all([customersQuery.refetch(), plansQuery.refetch(), pickupsQuery.refetch(), subscriptionsQuery.refetch(), settingsQuery.refetch()]); };
  const exportCsv = () => {
    try {
      const file = new Blob([customerRowsToCsv(filteredRows)], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(file);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `medwaste-customers-${todayInCairo()}.csv`;
      document.body.append(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      toast.success(t('adminCustomerCsvReady'));
    } catch {
      toast.error(t('adminCustomerCsvFailed'));
    }
  };

  const columns = [
    { key: 'facility', label: t('adminCustomerColumnFacility'), render: (row: AdminCustomerRow) => <div className="grid min-w-0 gap-1"><Link to={`/admin/customers/${encodeURIComponent(row.customer.id)}`} className="w-fit max-w-full break-words rounded font-semibold text-ink-900 underline-offset-4 hover:text-teal-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500">{row.customer.facilityName}</Link><span className="text-xs text-slate-500">{row.customer.city ?? t('adminCustomerNoDate')}</span></div> },
    { key: 'package', label: t('adminCustomerColumnPackage'), render: (row: AdminCustomerRow) => <span>{row.plan?.name ?? t('adminCustomerNoDate')}</span> },
    { key: 'status', label: t('adminCustomerColumnStatus'), render: (row: AdminCustomerRow) => <CustomerBadge status={row.status} /> },
    { key: 'period-end', label: t('adminCustomerColumnPeriodEnd'), render: (row: AdminCustomerRow) => { const end = periodEndText(row); return <span className={`grid gap-1 text-xs ${end.classes}`}><span>{end.text}</span>{end.suffix && <span className="text-[10px]">({end.suffix})</span>}</span>; } },
    { key: 'usage', label: t('adminCustomerColumnUsage'), render: (row: AdminCustomerRow) => row.usageKg === null || !row.plan ? <span className="text-slate-500">{t('adminCustomerNoDate')}</span> : <div className="min-w-0 max-w-32"><UsageMeter usedKg={row.usageKg} includedKg={row.plan.includedKgPerMonth} label={t('adminCustomerUsageLabel')} /></div> },
    { key: 'next-pickup', label: t('adminCustomerColumnNextPickup'), render: (row: AdminCustomerRow) => row.nextPickup ? <span className="text-xs">{formatCustomerDate(`${row.nextPickup.scheduledDate}T00:00:00.000Z`)}</span> : <span className="text-slate-500">{t('adminCustomerNoDate')}</span> },
    { key: 'last-pickup', label: t('adminCustomerColumnLastPickup'), render: (row: AdminCustomerRow) => row.lastPickup ? <span className="text-xs">{lastPickupDate(row)}</span> : <span className="text-slate-500">{t('adminCustomerNoDate')}</span> },
    { key: 'open', label: t('adminCustomerColumnOpen'), render: (row: AdminCustomerRow) => <Link to={`/admin/customers/${encodeURIComponent(row.customer.id)}`} aria-label={`${t('adminCustomerColumnOpen')}: ${row.customer.facilityName}`} className="inline-grid h-11 w-11 place-items-center rounded-xl text-teal-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500"><FontAwesomeIcon icon={faArrowRight} aria-hidden="true" /></Link> },
  ] as const;

  const mobileRender = (row: AdminCustomerRow) => {
    const end = periodEndText(row);
    return <div className="grid min-w-0 gap-3">
      <div className="grid min-w-0 gap-1"><Link to={`/admin/customers/${encodeURIComponent(row.customer.id)}`} className="w-fit max-w-full break-words text-base font-semibold text-ink-900 underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500">{row.customer.facilityName}</Link><span className="text-xs text-slate-500">{row.customer.city ?? t('adminCustomerNoDate')}</span></div>
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-2"><span className="text-sm text-ink-900">{row.plan?.name ?? t('adminCustomerNoDate')}</span><CustomerBadge status={row.status} /></div>
      <dl className="grid min-w-0 gap-2 border-t border-mist-100 pt-3 text-xs"><div className="flex justify-between gap-3"><dt className="text-slate-500">{t('adminCustomerColumnPeriodEnd')}</dt><dd className={`text-right ${end.classes}`}>{end.text}{end.suffix && ` (${end.suffix})`}</dd></div><div className="grid gap-1"><dt className="text-slate-500">{t('adminCustomerColumnUsage')}</dt><dd>{row.usageKg === null || !row.plan ? t('adminCustomerNoDate') : <UsageMeter usedKg={row.usageKg} includedKg={row.plan.includedKgPerMonth} label={t('adminCustomerUsageLabel')} />}</dd></div><div className="flex justify-between gap-3"><dt className="text-slate-500">{t('adminCustomerColumnNextPickup')}</dt><dd>{row.nextPickup ? formatCustomerDate(`${row.nextPickup.scheduledDate}T00:00:00.000Z`) : t('adminCustomerNoDate')}</dd></div></dl>
    </div>;
  };

  const pageHeaderSubtitle = state.pill === 'renewing'
    ? t('adminCustomerRenewingSubtitle').replace('{count}', String(renewingCount)).replace('{start}', dateStart).replace('{end}', dateEnd)
    : `${t('adminCustomerFacilitiesSummary').replace('{count}', String(rows.length))}. ${t('adminCustomerSubtitle')}`;

  return <main className="grid min-w-0 gap-6">
    <PageHeader title={t('adminCustomerTitle')} subtitle={pageHeaderSubtitle} actions={<Button type="button" variant="outline" leadingIcon={faDownload} onClick={exportCsv} disabled={loading || error}>{t('adminCustomerExportCsv')}</Button>} />
    <div className="grid min-w-0 gap-4 sm:grid-cols-2 xl:grid-cols-3">
      <StatCard id="admin-customer-count" label={t('adminCustomerTitle')} value={String(rows.length)} />
      <StatCard id="admin-customer-pending" label={t('adminCustomerPendingPill')} value={String(pendingCount)} />
      <StatCard id="admin-customer-renewing" label={renewingLabel} value={String(renewingCount)} detail={`${dateStart} – ${dateEnd}`} />
    </div>
    <Card className="grid min-w-0 gap-4 p-4 sm:p-5">
      <div className="grid min-w-0 gap-3 md:grid-cols-[minmax(16rem,1fr)_auto] md:items-end">
        <label className="grid min-w-0 gap-1.5 text-xs font-semibold text-ink-900">{t('adminCustomerSearchLabel')}<input type="search" value={state.query} onChange={(event) => changeState({ query: event.target.value, page: 1 })} placeholder={t('adminCustomerSearch')} className="min-h-11 min-w-0 rounded-xl border border-mist-100 bg-white px-3 text-sm font-normal placeholder:text-slate-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500" /></label>
        <div className="flex flex-wrap items-center justify-between gap-2 md:justify-end">
          <div className="hidden items-end gap-3 md:flex"><label className="grid gap-1.5 text-xs font-semibold text-ink-900">{t('adminCustomerStatusFilter')}<select aria-label={t('adminCustomerStatusFilter')} value={state.status} onChange={(event) => changeState({ status: event.target.value as CustomerListState['status'], page: 1 })} className="min-h-11 w-44 rounded-xl border border-mist-100 bg-white px-3 text-sm font-normal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500"><option value="">{t('adminCustomerAllStatuses')}</option>{statusOptions.map(({ key, label }) => <option key={key} value={key}>{label}</option>)}</select></label><label className="grid gap-1.5 text-xs font-semibold text-ink-900">{t('adminCustomerPackageFilter')}<select aria-label={t('adminCustomerPackageFilter')} value={state.packageId} onChange={(event) => changeState({ packageId: event.target.value, page: 1 })} className="min-h-11 w-44 rounded-xl border border-mist-100 bg-white px-3 text-sm font-normal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500"><option value="">{t('adminCustomerAllPackages')}</option>{(plansQuery.data ?? []).map((plan) => <option key={plan.code} value={plan.code}>{plan.name}</option>)}</select></label></div>
          <Button type="button" variant="outline" leadingIcon={faFilter} aria-expanded={filterSheetOpen} className="md:hidden" onClick={() => setFilterSheetOpen(true)}>{t('adminCustomerOpenFilters')}</Button>
          {hasFilters && <Button type="button" variant="ghost" onClick={clearFilters}>{t('adminCustomerClearFilters')}</Button>}
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" aria-pressed={state.pill === 'pending'} onClick={() => changeState({ pill: state.pill === 'pending' ? '' : 'pending', page: 1 })} className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500 ${state.pill === 'pending' ? 'border-teal-700 bg-mist-100 font-semibold text-ink-900' : 'border-mist-100 bg-white text-slate-500'}`}>{t('adminCustomerPendingPill')}<span className="font-mono text-xs">{pendingCount}</span></button>
        <button type="button" aria-pressed={state.pill === 'renewing'} onClick={() => changeState({ pill: state.pill === 'renewing' ? '' : 'renewing', page: 1 })} className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500 ${state.pill === 'renewing' ? 'border-teal-700 bg-mist-100 font-semibold text-ink-900' : 'border-mist-100 bg-white text-slate-500'}`}>{renewingLabel}<span className="font-mono text-xs">{renewingCount}</span></button>
      </div>
    </Card>
    {loading ? <DashboardSkeleton variant="table" label={t('adminCustomerTitle')} />
      : error ? <ErrorState title={t('adminCustomerErrorTitle')} description={t('adminCustomerErrorDescription')} retryLabel={t('adminManifestTryAgain')} onRetry={retry} />
        : (forced === 'empty' || (!rows.length && !hasFilters)) ? <Card><EmptyState headingLevel={2} title={t('adminCustomerEmptyTitle')} description={t('adminCustomerEmptyDescription')} /></Card>
          : !filteredRows.length ? <Card><EmptyState headingLevel={2} title={t('adminCustomerNoResultsTitle')} description={t('adminCustomerNoResultsDescription')} action={<Button type="button" variant="outline" onClick={clearFilters}>{t('adminCustomerClearFilters')}</Button>} /></Card>
            : <Card className="min-w-0 overflow-hidden p-0"><ResponsiveTable caption={t('adminCustomerTitle')} columns={columns} rows={page.rows} rowKey={({ customer }) => customer.id} mobileRender={mobileRender} footer={paginationFooter(page, (pageNumber) => changeState({ page: pageNumber }))} /></Card>}
    <Drawer open={filterSheetOpen} side="bottom" onOpenChange={setFilterSheetOpen} title={t('adminCustomerOpenFilters')} className="max-h-[85vh] w-full rounded-t-3xl p-5 md:hidden">
      <CustomerFilters state={state} plans={plansQuery.data ?? []} renewalWindowDays={renewalWindowDays} onChange={(change) => changeState({ ...change, page: 1 })} onPill={(pill) => changeState({ pill, page: 1 })} />
      <div className="sticky bottom-0 mt-5 flex flex-wrap justify-end gap-3 border-t border-mist-100 bg-white pt-4"><Button type="button" variant="outline" onClick={clearFilters}>{t('adminCustomerClearFilters')}</Button><Button type="button" onClick={() => setFilterSheetOpen(false)}>{t('adminCustomerApplyFilters')}</Button></div>
    </Drawer>
  </main>;
}
