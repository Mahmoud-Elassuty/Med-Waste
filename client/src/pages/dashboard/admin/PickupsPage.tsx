import { useEffect, useMemo, useState } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faArrowRight, faPlus, faTriangleExclamation } from '@fortawesome/free-solid-svg-icons';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import type { PackageDTO, Pickup, PickupStatus } from '@medwaste/shared';
import { formatCustomerDate, formatKg } from '../../../lib/customer/format';
import { useAdminCustomers, useAdminPickups } from '../../../hooks/useAdminPickups';
import { usePlans } from '../../../hooks/useCustomerData';
import { Card, DashboardSkeleton, ErrorState, FilterPills, PageHeader, ResponsiveTable, StatCard, StatusBadge, StreamChip } from '../../../components/dashboard';
import { Button } from '../../../components/ui/Button';
import { EmptyState } from '../../../components/ui/EmptyState';
import { Drawer } from '../../../components/ui/Modal';
import { PickupActionDialog, type PickupDialogAction } from './PickupActionDialog';
import { PickupActionMenu, type PickupMenuAction } from './PickupActionMenu';
import { CreatePickupDrawer } from './CreatePickupDrawer';
import { RecordCollectionDialog } from './RecordCollectionDialog';
import {
  adminPickupStats, filterAdminPickups, normalizeAdminPickupSearch, paginateAdminPickups,
  parseAdminPickupListState, sortAdminPickups, todayInCairo, type AdminPickupListState, type AdminPickupRowData,
} from '../../../lib/admin/pickups';
import { t } from '../../../lib/i18n';

const dateWeekdayFormatter = new Intl.DateTimeFormat('en-GB', { weekday: 'short', timeZone: 'UTC' });
function forcedState(search: string): 'loading' | 'empty' | 'error' | null {
  if (import.meta.env.VITE_USE_MOCK !== 'true') return null;
  const state = new URLSearchParams(search).get('state');
  return state === 'loading' || state === 'empty' || state === 'error' ? state : null;
}

function serializeState(state: AdminPickupListState): string {
  const params = new URLSearchParams();
  if (state.tab !== 'requested') params.set('tab', state.tab);
  if (state.query) params.set('q', state.query);
  if (state.date) params.set('date', state.date);
  if (state.packageCode) params.set('package', state.packageCode);
  if (state.overdue) params.set('overdue', 'true');
  if (state.on) params.set('on', state.on);
  if (state.page > 1) params.set('page', String(state.page));
  return params.toString();
}

function actualKg(pickup: Pickup): number | null {
  if (!pickup.items.every(({ actualKg: value }) => value !== undefined)) return null;
  return pickup.items.reduce((sum, item) => sum + (item.actualKg ?? 0), 0);
}

function numberOfStatus(rows: readonly AdminPickupRowData[], status: PickupStatus): number {
  return rows.filter(({ pickup }) => pickup.status === status).length;
}

function RowDate({ pickup }: { pickup: Pickup }) {
  const today = todayInCairo();
  const overdue = pickup.status === 'scheduled' && pickup.scheduledDate < today;
  const date = new Date(`${pickup.scheduledDate}T00:00:00.000Z`);
  return <div className="grid min-w-0 gap-1">
    <span className="font-medium text-ink-900">{formatCustomerDate(pickup.scheduledDate)} <span className="text-slate-500">· {dateWeekdayFormatter.format(date)}</span></span>
    {pickup.scheduledDate === today && <span className="text-xs font-semibold text-teal-700">{t('adminPickupToday')}</span>}
    {overdue && <span className="inline-flex w-fit items-center gap-1 rounded-full bg-status-missed/10 px-2 py-1 text-xs font-semibold text-status-missed"><FontAwesomeIcon icon={faTriangleExclamation} aria-hidden="true" />{t('adminPickupOverdueTag')}</span>}
  </div>;
}

function Streams({ pickup }: { pickup: Pickup }) {
  return <div className="flex min-w-0 flex-wrap items-center gap-1.5">
    {pickup.items.slice(0, 3).map((item) => <StreamChip key={item.id} stream={item.wasteType} />)}
    {pickup.items.length > 3 && <span className="font-mono text-xs text-slate-500">{t('adminPickupMoreStreams').replace('{count}', String(pickup.items.length - 3))}</span>}
  </div>;
}

function PickupMobileCard({ row, onAction }: { row: AdminPickupRowData; onAction: (pickup: Pickup, action: PickupMenuAction) => void }) {
  const { pickup, facilityName, city } = row;
  const href = `/admin/pickups/${encodeURIComponent(pickup.id)}`;
  const actual = actualKg(pickup);
  return <div className="grid min-w-0 gap-3">
    <div className="flex min-w-0 items-start justify-between gap-2">
      <div className="grid min-w-0 gap-1">
        <Link to={href} className="inline-flex min-h-11 w-fit max-w-full items-center rounded-md font-mono text-sm font-semibold text-ink-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500">{pickup.number}<FontAwesomeIcon className="ml-2 text-xs text-teal-700" aria-hidden="true" icon={faArrowRight} /></Link>
        <span className="break-words text-sm font-medium text-ink-900">{facilityName}</span>
        <span className="text-xs text-slate-500">{city}</span>
      </div>
      <PickupActionMenu pickup={pickup} onAction={(action) => onAction(pickup, action)} />
    </div>
    <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 border-y border-mist-100 py-3"><RowDate pickup={pickup} /><StatusBadge kind="pickup" status={pickup.status} /></div>
    <Streams pickup={pickup} />
    <p className="font-mono text-xs tabular-nums text-slate-500">{formatKg(pickup.items.reduce((sum, item) => sum + item.estimatedKg, 0))} / {actual === null ? t('adminPickupActualMissing') : formatKg(actual)}</p>
  </div>;
}

function FilterControls({ state, update, suffix, onApply }: { state: AdminPickupListState; update: (next: Partial<AdminPickupListState>) => void; suffix: string; onApply?: () => void }) {
  return <div className="grid min-w-0 gap-3 md:flex md:flex-wrap md:items-end">
    <div className="grid min-w-0 gap-1.5 md:flex-1">
      <label htmlFor={`admin-pickup-search-${suffix}`} className="font-mono text-[10px] font-medium uppercase tracking-wider text-slate-500">{t('adminPickupSearch')}</label>
      <input id={`admin-pickup-search-${suffix}`} type="search" value={state.query} onChange={(event) => update({ query: event.target.value, page: 1 })} placeholder={t('adminPickupSearch')} className="min-h-11 min-w-0 rounded-xl border border-mist-100 bg-white px-3 text-sm text-ink-900 placeholder:text-slate-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500" />
    </div>
    <div className="grid gap-1.5 sm:grid-cols-2 md:flex md:gap-3">
      <label className="grid min-w-0 gap-1.5 font-mono text-[10px] font-medium uppercase tracking-wider text-slate-500">{t('adminPickupDateFilter')}
        <select value={state.date} onChange={(event) => update({ date: event.target.value as AdminPickupListState['date'], page: 1 })} className="min-h-11 min-w-0 rounded-xl border border-mist-100 bg-white px-3 font-sans text-sm font-normal normal-case tracking-normal text-ink-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500">
          <option value="">{t('adminPickupDateAny')}</option><option value="today">{t('adminPickupDateToday')}</option><option value="week">{t('adminPickupDateWeek')}</option><option value="month">{t('adminPickupDateMonth')}</option>
        </select>
      </label>
      <label className="grid min-w-0 gap-1.5 font-mono text-[10px] font-medium uppercase tracking-wider text-slate-500">{t('adminPickupPackageFilter')}
        <select value={state.packageCode} onChange={(event) => update({ packageCode: event.target.value as AdminPickupListState['packageCode'], page: 1 })} className="min-h-11 min-w-0 rounded-xl border border-mist-100 bg-white px-3 font-sans text-sm font-normal normal-case tracking-normal text-ink-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500">
          <option value="">{t('adminPickupPackageAny')}</option><option value="basic">{t('adminPickupPackageBasic')}</option><option value="standard">{t('adminPickupPackageStandard')}</option><option value="premium">{t('adminPickupPackagePremium')}</option><option value="custom">{t('adminPickupPackageCustom')}</option>
        </select>
      </label>
    </div>
    <label className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-mist-100 bg-white px-3 text-sm text-ink-900"><input type="checkbox" checked={state.overdue} onChange={(event) => update({ overdue: event.target.checked, page: 1 })} className="h-4 w-4 accent-teal-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500" />{t('adminPickupFilterOverdue')}</label>
    {onApply && <Button type="button" variant="secondary" onClick={onApply}>{t('adminPickupFilterApply')}</Button>}
  </div>;
}

export function AdminPickupsPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const [, setSearchParams] = useSearchParams();
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [actionDialog, setActionDialog] = useState<{ pickup: Pickup; action: PickupDialogAction } | null>(null);
  const [collectingPickup, setCollectingPickup] = useState<Pickup | null>(null);
  const pickupsQuery = useAdminPickups();
  const customersQuery = useAdminCustomers();
  const plansQuery = usePlans();
  const state = useMemo(() => parseAdminPickupListState(location.search), [location.search]);
  const forced = forcedState(location.search);

  useEffect(() => {
    const normalized = normalizeAdminPickupSearch(location.search);
    if (normalized !== location.search.replace(/^\?/, '')) setSearchParams(normalized, { replace: true });
  }, [location.search, setSearchParams]);

  const update = (next: Partial<AdminPickupListState>) => {
    const updated = { ...state, ...next };
    if (next.date) updated.on = '';
    if (next.on) updated.date = '';
    setSearchParams(serializeState(updated), { replace: true });
  };
  const customerMap = useMemo(() => new Map((customersQuery.data ?? []).map((customer) => [customer.id, customer])), [customersQuery.data]);
  const planMap = useMemo(() => new Map<string, PackageDTO>((plansQuery.data ?? []).map((plan) => [plan.code, plan])), [plansQuery.data]);
  const rows = useMemo<AdminPickupRowData[]>(() => (pickupsQuery.data ?? []).map((pickup) => {
    const customer = customerMap.get(pickup.customerId);
    return { pickup, facilityName: customer?.facilityName ?? t('adminPickupNoCustomer'), city: customer?.city ?? '' };
  }), [pickupsQuery.data, customerMap]);
  const filtered = useMemo(() => sortAdminPickups(filterAdminPickups(forced === 'empty' ? [] : rows, state), state.tab), [forced, rows, state]);
  const page = paginateAdminPickups(filtered, state.page, 12);
  const stats = useMemo(() => adminPickupStats(pickupsQuery.data ?? []), [pickupsQuery.data]);
  const retry = () => { void Promise.all([pickupsQuery.refetch(), customersQuery.refetch(), plansQuery.refetch()]); };
  const isLoading = pickupsQuery.isLoading || customersQuery.isLoading || plansQuery.isLoading;
  const isError = pickupsQuery.isError || customersQuery.isError || plansQuery.isError;
  const activeFilters = state.tab !== 'requested' || Boolean(state.query || state.date || state.on || state.packageCode || state.overdue);
  const handlePickupAction = (pickup: Pickup, action: PickupMenuAction) => {
    if (action === 'record') setCollectingPickup(pickup);
    else setActionDialog({ pickup, action });
  };

  if (forced === 'loading' || (forced !== 'error' && forced !== 'empty' && isLoading)) return <DashboardSkeleton variant="table" label={t('adminPickupLoading')} />;
  if (forced === 'error' || isError) return <div className="grid min-w-0 gap-6"><PageHeader title={t('adminPickupsTitle')} subtitle={t('adminPickupsSubtitle')} showTitle={false} /><ErrorState title={t('adminPickupLoadErrorTitle')} description={t('adminPickupLoadErrorDescription')} retryLabel={t('adminPickupTryAgain')} onRetry={retry} /></div>;

  const allRows = forced === 'empty' ? [] : rows;
  const tabOptions = [
    { value: 'requested', label: `${t('adminPickupTabRequested')} (${numberOfStatus(allRows, 'requested')})` },
    { value: 'scheduled', label: `${t('adminPickupTabScheduled')} (${numberOfStatus(allRows, 'scheduled')})` },
    { value: 'completed', label: `${t('adminPickupTabCompleted')} (${numberOfStatus(allRows, 'completed')})` },
    { value: 'cancelled-missed', label: `${t('adminPickupTabCancelledMissed')} (${allRows.filter(({ pickup }) => pickup.status === 'cancelled' || pickup.status === 'missed').length})` },
    { value: 'all', label: `${t('adminPickupTabAll')} (${allRows.length})` },
  ] as const;
  const pagination = page.total > 0 ? <div className="flex flex-wrap items-center justify-between gap-3 border-t border-mist-100 px-4 py-3 sm:px-5">
    <p aria-live="polite" className="font-mono text-xs tabular-nums text-slate-500">{t('adminPickupShowing').replace('{start}', String(page.start)).replace('{end}', String(page.end)).replace('{total}', String(page.total))}</p>
    <div className="flex min-w-0 items-center gap-2"><Button type="button" variant="outline" size="sm" disabled={page.page <= 1} onClick={() => update({ page: page.page - 1 })}>{t('adminPickupPrevious')}</Button><span className="min-w-24 text-center font-mono text-[10px] text-slate-500">{t('adminPickupPage').replace('{page}', String(page.page)).replace('{pages}', String(page.pageCount))}</span><Button type="button" variant="outline" size="sm" disabled={page.page >= page.pageCount} onClick={() => update({ page: page.page + 1 })}>{t('adminPickupNext')}</Button></div>
  </div> : null;
  const columns = [
    { key: 'pickup', label: t('adminPickupColumnPickup'), render: ({ pickup }: AdminPickupRowData) => <Link to={`/admin/pickups/${encodeURIComponent(pickup.id)}`} className="inline-grid min-h-11 content-center rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500"><span className="font-mono text-xs font-semibold text-ink-900">{pickup.number}</span><span className="mt-1 text-xs text-slate-500">{t('adminPickupRequestedOn').replace('{date}', formatCustomerDate(pickup.createdAt))}</span></Link> },
    { key: 'facility', label: t('adminPickupColumnFacility'), render: ({ facilityName, city }: AdminPickupRowData) => <span className="grid min-w-0 gap-1"><span className="break-words font-medium text-ink-900">{facilityName}</span><span className="text-xs text-slate-500">{city}</span></span> },
    { key: 'date', label: t('adminPickupColumnDate'), render: ({ pickup }: AdminPickupRowData) => <RowDate pickup={pickup} /> },
    { key: 'status', label: t('adminPickupColumnStatus'), render: ({ pickup }: AdminPickupRowData) => <StatusBadge kind="pickup" status={pickup.status} /> },
    { key: 'streams', label: t('adminPickupColumnStreams'), render: ({ pickup }: AdminPickupRowData) => <Streams pickup={pickup} /> },
    { key: 'weight', label: t('adminPickupColumnWeights'), render: ({ pickup }: AdminPickupRowData) => <span className="font-mono text-xs tabular-nums">{formatKg(pickup.items.reduce((sum, item) => sum + item.estimatedKg, 0))} / {actualKg(pickup) === null ? t('adminPickupActualMissing') : formatKg(actualKg(pickup)!)}</span> },
    { key: 'package', label: t('adminPickupColumnPackage'), render: ({ pickup }: AdminPickupRowData) => <span className="text-sm">{planMap.get(pickup.packageId)?.name ?? pickup.packageId}</span> },
    { key: 'actions', label: t('adminPickupColumnActions'), render: ({ pickup }: AdminPickupRowData) => <PickupActionMenu pickup={pickup} onAction={(action) => handlePickupAction(pickup, action)} /> },
  ] as const;
  const filterToolbar = <div className="grid min-w-0 gap-4">
    <div className="flex min-w-0 flex-wrap items-center justify-between gap-3">
      <div className="min-w-0 flex-1 overflow-x-auto pb-1">
        <FilterPills label={t('adminPickupTabsLabel')} options={tabOptions} value={state.tab} onChange={(tab) => update({ tab, page: 1 })} className="w-max" />
      </div>
      {activeFilters && <Button type="button" variant="ghost" size="sm" onClick={() => setSearchParams(new URLSearchParams(), { replace: true })}>{t('adminPickupClearFilters')}</Button>}
      <Button type="button" variant="outline" size="sm" className="md:hidden" onClick={() => setFilterSheetOpen(true)}>{t('adminPickupFilterOpen')}</Button>
    </div>
    <div className="hidden md:block"><FilterControls state={state} update={update} suffix="desktop" /></div>
    <Drawer open={filterSheetOpen} onOpenChange={setFilterSheetOpen} title={t('adminPickupFilterSheet')} side="bottom">
      <FilterControls state={state} update={update} suffix="mobile" onApply={() => setFilterSheetOpen(false)} />
    </Drawer>
  </div>;
  const statLink = (tab: AdminPickupListState['tab'], extra: Partial<AdminPickupListState> = {}) => `/admin/pickups?${serializeState({ tab, query: '', date: '', on: '', packageCode: '', overdue: false, page: 1, ...extra })}`;

  return <div className="grid min-w-0 gap-5 sm:gap-6">
    <PageHeader title={t('adminPickupsTitle')} subtitle={t('adminPickupsSubtitle')} showTitle={false} />
    <nav aria-label={t('adminPickupSegmentLabel')} className="flex flex-wrap items-center justify-between gap-3">
      <div className="inline-flex gap-1 rounded-full border border-mist-100 bg-white p-1">
        <Link to="/admin/pickups" aria-current="page" className="inline-flex min-h-10 items-center rounded-full bg-ink-900 px-4 text-sm font-semibold text-white">{t('adminPickupsTitle')}</Link>
        <Link to="/admin/pickups/manifests" className="inline-flex min-h-10 items-center rounded-full px-4 text-sm font-semibold text-ink-900 hover:bg-mist-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500">{t('adminPickupsManifests')}</Link>
      </div>
      <Button type="button" leadingIcon={faPlus} onClick={() => setCreateOpen(true)}>{t('adminPickupsCreate')}</Button>
    </nav>
    <section aria-label={t('adminPickupStatsLabel')} className="grid min-w-0 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <h2 className="sr-only">{t('adminPickupStatsLabel')}</h2>
      <Link to={statLink('requested')} className="rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500"><StatCard id="admin-awaiting" label={t('adminPickupsAwaiting')} value={String(stats.requested)} /></Link>
      <Link to={statLink('scheduled', { date: 'week', overdue: false })} className="rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500"><StatCard id="admin-scheduled-week" label={t('adminPickupsScheduledWeek')} value={String(stats.scheduledThisWeek)} /></Link>
      <Link to={statLink('scheduled', { date: '', overdue: true })} className="rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500"><StatCard id="admin-overdue" label={t('adminPickupsOverdue')} value={String(stats.overdue)} detail={<span className="inline-flex items-center gap-2 text-status-missed"><FontAwesomeIcon icon={faTriangleExclamation} aria-hidden="true" />{t('adminPickupOverdueTag')}</span>} /></Link>
      <Link to={statLink('completed', { date: 'month', overdue: false })} className="rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500"><StatCard id="admin-completed-month" label={t('adminPickupsCompletedMonth')} value={String(stats.completedThisMonth)} detail={formatKg(stats.completedKgThisMonth)} /></Link>
    </section>
    <Card className="grid min-w-0 gap-4 p-4 sm:p-5">
      {filterToolbar}
      {page.total === 0
        ? <EmptyState headingLevel={2} title={rows.length === 0 || forced === 'empty' ? t('adminPickupNoDataTitle') : t('adminPickupNoResultsTitle')} description={rows.length === 0 || forced === 'empty' ? t('adminPickupNoDataDescription') : t('adminPickupNoResultsDescription')} action={rows.length > 0 && forced !== 'empty' ? <Button type="button" variant="outline" onClick={() => setSearchParams(new URLSearchParams(), { replace: true })}>{t('adminPickupClearFilters')}</Button> : undefined} />
        : <ResponsiveTable caption={t('adminPickupTableCaption')} columns={columns} rows={page.rows} rowKey={({ pickup }) => pickup.id} rowLabel={({ pickup, facilityName }) => t('adminPickupRowLabel').replace('{number}', pickup.number).replace('{facility}', facilityName)} footer={pagination} mobileRender={(row) => <PickupMobileCard row={row} onAction={handlePickupAction} />} />}
    </Card>
    {createOpen && <CreatePickupDrawer onOpenChange={setCreateOpen} onCreated={() => setCreateOpen(false)} />}
    {actionDialog && <PickupActionDialog key={`${actionDialog.pickup.id}-${actionDialog.action}`} pickup={actionDialog.pickup} action={actionDialog.action} facilityName={customerMap.get(actionDialog.pickup.customerId)?.facilityName ?? t('adminPickupNoCustomer')} packageInfo={planMap.get(actionDialog.pickup.packageId)} onOpenChange={(open) => { if (!open) setActionDialog(null); }} onSuccess={() => setActionDialog(null)} />}
    {collectingPickup && <RecordCollectionDialog pickup={collectingPickup} onOpenChange={(open) => { if (!open) setCollectingPickup(null); }} onViewManifest={(number) => navigate(`/admin/pickups/manifests/${encodeURIComponent(number)}`)} onBackToPickups={() => navigate('/admin/pickups')} />}
  </div>;
}
