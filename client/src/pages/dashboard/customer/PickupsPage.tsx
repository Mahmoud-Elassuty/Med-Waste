import { useEffect, useMemo } from 'react';
import { faArrowRight } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Button } from '../../../components/ui/Button';
import { EmptyState } from '../../../components/ui/EmptyState';
import { Input } from '../../../components/ui/Input';
import { Card, CardHeading, DashboardSkeleton, ErrorState, FilterPills, PageHeader, RequestPickupAction, ResponsiveTable, StatusBadge, StreamChip } from '../../../components/dashboard';
import { useManifests, usePickups, useSubscription } from '../../../hooks/useCustomerData';
import { formatCustomerDate, formatKg } from '../../../lib/customer/format';
import { filterAndSortPickups, countPickupsByFilter, paginatePickups, parsePickupListState, normalizedPickupListSearch, PICKUP_FILTERS, type PickupFilter } from '../../../lib/customer/pickups';
import { latestManifest, nextPickup } from '../../../lib/customer/logic';
import { t } from '../../../lib/i18n';
import type { Pickup } from '@medwaste/shared';

const PAGE_SIZE = 8;

function forcedState(search: string): 'loading' | 'empty' | 'error' | null {
  if (import.meta.env.VITE_USE_MOCK !== 'true') return null;
  const state = new URLSearchParams(search).get('state');
  return state === 'loading' || state === 'empty' || state === 'error' ? state : null;
}

export function PickupsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const search = searchParams.toString();
  const state = useMemo(() => parsePickupListState(search), [search]);
  const forced = forcedState(search);
  const pickupsQuery = usePickups();
  const manifestsQuery = useManifests();
  const subscriptionQuery = useSubscription();
  const allPickups = forced === 'empty' ? [] : pickupsQuery.data ?? [];
  const filteredPickups = useMemo(() => filterAndSortPickups(allPickups, state.tab, state.query), [allPickups, state.tab, state.query]);
  const page = paginatePickups(filteredPickups, state.page, PAGE_SIZE);
  const filterOptions = PICKUP_FILTERS.map((filter) => ({
    value: filter,
    label: `${t(`pickupFilter${filter[0]!.toUpperCase()}${filter.slice(1)}` as 'pickupFilterAll' | 'pickupFilterActive' | 'pickupFilterCompleted' | 'pickupFilterClosed')} (${countPickupsByFilter(allPickups, filter)})`,
  }));

  useEffect(() => {
    const normalized = normalizedPickupListSearch(search);
    if (normalized !== search) setSearchParams(new URLSearchParams(normalized), { replace: true });
  }, [search, setSearchParams]);

  useEffect(() => {
    if (state.page !== page.page) {
      const next = new URLSearchParams(search);
      if (page.page === 1) next.delete('page'); else next.set('page', String(page.page));
      setSearchParams(next, { replace: true });
    }
  }, [page.page, search, setSearchParams, state.page]);

  const setListState = (nextState: Partial<Pick<typeof state, 'tab' | 'query' | 'page'>>) => {
    const next = new URLSearchParams(search);
    const nextTab = nextState.tab ?? state.tab;
    const nextQuery = nextState.query ?? state.query;
    const nextPage = nextState.page ?? state.page;
    if (nextTab === 'all') next.delete('tab'); else next.set('tab', nextTab);
    if (nextQuery.trim()) next.set('q', nextQuery.trim()); else next.delete('q');
    if (nextPage <= 1) next.delete('page'); else next.set('page', String(nextPage));
    setSearchParams(next);
  };

  const retry = () => { void pickupsQuery.refetch(); void manifestsQuery.refetch(); void subscriptionQuery.refetch(); };
  if (forced === 'loading') return <DashboardSkeleton variant="table" label={t('pickupListLoading')} />;
  if (forced === 'error' || pickupsQuery.isError || manifestsQuery.isError || subscriptionQuery.isError) return <div className="grid gap-6"><PageHeader title={t('pickupPageTitle')} subtitle={t('pickupListSubtitle')} /><ErrorState title={t('pickupListErrorTitle')} description={t('pickupListErrorDescription')} onRetry={retry} /></div>;
  if (forced !== 'empty' && (pickupsQuery.isLoading || manifestsQuery.isLoading || subscriptionQuery.isLoading)) return <DashboardSkeleton variant="table" label={t('pickupListLoading')} />;

  const manifests = manifestsQuery.data ?? [];
  const upcoming = nextPickup(allPickups);
  const latest = latestManifest(manifests);
  const inProgress = allPickups.filter(({ status }) => ['requested', 'scheduled', 'rescheduled', 'collected'].includes(status));
  const breakdown = (['requested', 'scheduled', 'rescheduled', 'collected'] as const)
    .map((status) => ({ status, count: inProgress.filter((pickup) => pickup.status === status).length }))
    .filter(({ count }) => count > 0)
    .map(({ status, count }) => `${count} ${t(`status${status[0]!.toUpperCase()}${status.slice(1)}` as 'statusRequested' | 'statusScheduled' | 'statusRescheduled' | 'statusCollected')}`)
    .join(' · ');

  const columns = [
    { key: 'pickup', label: t('pickupColumnPickup'), render: (pickup: Pickup) => <Link to={`/app/pickups/${pickup.id}`} onClick={(event) => event.stopPropagation()} className="grid min-h-11 content-center rounded-md font-semibold text-teal-700 underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500"><span>{formatCustomerDate(pickup.scheduledDate)}</span><span className="font-mono text-xs text-slate-500">{pickup.number}</span></Link> },
    { key: 'status', label: t('pickupColumnStatus'), render: (pickup: Pickup) => <StatusBadge kind="pickup" status={pickup.status} /> },
    { key: 'streams', label: t('pickupColumnStreams'), render: (pickup: Pickup) => <div className="flex flex-wrap gap-1.5">{pickup.items.map(({ wasteType }) => <StreamChip key={wasteType} stream={wasteType} />)}</div> },
    { key: 'weight', label: t('pickupColumnWeight'), render: (pickup: Pickup) => {
      const estimated = pickup.items.reduce((sum, item) => sum + item.estimatedKg, 0);
      const actual = pickup.items.every((item) => item.actualKg !== undefined) ? pickup.items.reduce((sum, item) => sum + (item.actualKg ?? 0), 0) : null;
      return <span className="font-mono text-xs tabular-nums">{formatKg(estimated)} / {actual === null ? '–' : formatKg(actual)}</span>;
    } },
    { key: 'manifest', label: t('pickupColumnManifest'), render: (pickup: Pickup) => {
      const manifest = manifests.find(({ pickupId }) => pickupId === pickup.id);
      return manifest ? <Link to={`/verify/${manifest.verifyCode}`} onClick={(event) => event.stopPropagation()} className="font-mono text-xs text-teal-700 underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500">{manifest.manifestNumber}</Link> : <span aria-label={t('pickupNoManifest')}>–</span>;
    } },
    { key: 'open', label: t('pickupColumnOpen'), render: (pickup: Pickup) => <Link to={`/app/pickups/${pickup.id}`} onClick={(event) => event.stopPropagation()} aria-label={`${t('pickupOpenDetails')} ${pickup.number}`} className="inline-grid min-h-11 min-w-11 place-items-center rounded-full text-teal-700 hover:bg-mist-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500"><FontAwesomeIcon icon={faArrowRight} aria-hidden="true" /></Link> },
  ] as const;

  return <section className="grid min-w-0 gap-6">
    <PageHeader title={t('pickupPageTitle')} subtitle={t('pickupListSubtitle')} actions={<RequestPickupAction subscription={subscriptionQuery.data} />} />

    {allPickups.length > 0 && <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {upcoming && <Card><CardHeading level={2} eyebrow={t('pickupNextCollection')} title={formatCustomerDate(upcoming.scheduledDate)} action={<StatusBadge kind="pickup" status={upcoming.status} />} /><div className="mt-4 flex items-end justify-between gap-3"><span className="font-mono text-sm text-slate-500">{t('pickupEstimatedWeight')}: {formatKg(upcoming.items.reduce((sum, item) => sum + item.estimatedKg, 0))}</span><Link to={`/app/pickups/${upcoming.id}`} className="min-h-11 inline-flex items-center gap-2 rounded-md text-sm font-semibold text-teal-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500">{t('pickupDetails')}<FontAwesomeIcon icon={faArrowRight} aria-hidden="true" /></Link></div></Card>}
      <Card><CardHeading level={2} eyebrow={t('pickupInProgress')} title={`${inProgress.length}`} /><p className="mt-4 text-sm leading-6 text-slate-500">{breakdown || t('pickupNoActiveBreakdown')}</p></Card>
      {latest && <Card><CardHeading level={2} eyebrow={t('pickupLatestManifest')} title={latest.manifestNumber} /><div className="mt-4 grid gap-3 sm:flex sm:items-center sm:justify-between"><div className="grid gap-1"><span className="font-mono text-xs text-slate-500">{formatCustomerDate(latest.collectedAt)}</span>{latest.collectedBy && <span className="text-sm text-ink-900">{t('customerCollectedBy').replace('{name}', latest.collectedBy)}</span>}</div><Button to={`/verify/${latest.verifyCode}`} variant="outline" size="sm">{t('pickupVerify')}</Button></div></Card>}
    </div>}

    {allPickups.length === 0 ? <EmptyState headingLevel={2} title={t('pickupEmptyTitle')} description={t('pickupEmptyDescription')} action={<RequestPickupAction subscription={subscriptionQuery.data} />} /> : <>
      <div className="grid gap-4 rounded-2xl border border-mist-100 bg-white p-4 sm:p-5">
        <FilterPills label={t('pickupFiltersLabel')} options={filterOptions} value={state.tab} onChange={(tab: string) => setListState({ tab: tab as PickupFilter, page: 1 })} />
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
          <Input label={t('pickupSearchLabel')} type="search" value={state.query} placeholder={t('pickupSearchPlaceholder')} onChange={(event) => setListState({ query: event.target.value, page: 1 })} />
          {(state.query || state.tab !== 'all') && <Button variant="ghost" size="md" onClick={() => setListState({ tab: 'all', query: '', page: 1 })}>{t('pickupClearFilters')}</Button>}
        </div>
      </div>
      {filteredPickups.length === 0 ? <EmptyState headingLevel={2} title={t('pickupNoResultsTitle')} description={t('pickupNoResultsDescription')} action={<Button variant="outline" onClick={() => setListState({ tab: 'all', query: '', page: 1 })}>{t('pickupClearFilters')}</Button>} /> : <Card className="grid gap-4 p-0 sm:p-0">
        <ResponsiveTable caption={t('pickupTableCaption')} columns={columns} rows={page.rows} rowKey={({ id }) => id} rowLabel={({ number }) => `${t('pickupDetails')} ${number}`} onRowClick={({ id }) => navigate(`/app/pickups/${id}`)} />
        <div className="flex flex-col gap-3 border-t border-mist-100 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <p aria-live="polite" className="text-sm text-slate-500">{t('pickupShowingRange').replace('{start}', String(page.start)).replace('{end}', String(page.end)).replace('{total}', String(page.total))}</p>
          <div className="flex gap-2"><Button variant="outline" size="sm" disabled={page.page <= 1} onClick={() => setListState({ page: page.page - 1 })}>{t('pickupPrevious')}</Button><span className="grid min-h-11 min-w-11 place-items-center font-mono text-xs text-slate-500" aria-label={t('pickupPageNumber').replace('{page}', String(page.page)).replace('{pages}', String(page.pageCount))}>{page.page} / {page.pageCount}</span><Button variant="outline" size="sm" disabled={page.page >= page.pageCount} onClick={() => setListState({ page: page.page + 1 })}>{t('pickupNext')}</Button></div>
        </div>
      </Card>}
    </>}
  </section>;
}
