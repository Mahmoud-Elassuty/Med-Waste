import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { faChevronLeft, faChevronRight, faDownload, faPrint } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import type { WasteType } from '@medwaste/shared';
import { useManifests, useOrders, usePickups, usePlans, useProfile, useSubscription } from '../../../hooks/useCustomerData';
import { Card, DashboardSkeleton, ErrorState, PageHeader, ResponsiveTable, StatusBadge, UsageMeter, statusBadgeMap } from '../../../components/dashboard';
import { formatCustomerDate, formatKg } from '../../../lib/customer/format';
import { packageToDto } from '../../../lib/customer/logic';
import { buildCustomerReport, reportMonths, reportSubscriptionUsage, type ReportPickup } from '../../../lib/customer/reports';
import { formatMoney } from '../../../lib/format';
import { t, type TranslationKey } from '../../../lib/i18n';
import { useLocale } from '../../../lib/i18n/LocaleProvider';

const wasteLabels: Record<WasteType, TranslationKey> = {
  infectious: 'wasteInfectious', sharps: 'wasteSharps', pathological: 'wastePathological',
  pharmaceutical: 'wastePharmaceutical', chemical: 'wasteChemical', general: 'wasteGeneral',
};

function monthLabel(value: string, locale: 'en' | 'ar'): string {
  return new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' })
    .format(new Date(`${value}-01T00:00:00.000Z`));
}

function csvCell(value: string | number): string {
  const text = String(value);
  const safe = /^[=+@\-\t\r]/.test(text) ? `'${text}` : text;
  return `"${safe.replaceAll('"', '""')}"`;
}

function downloadCsv(month: string, facility: string, report: ReturnType<typeof buildCustomerReport>, usage: ReturnType<typeof reportSubscriptionUsage>, includedKg: number | undefined) {
  const rows: (string | number)[][] = [
    [t('reportCsvSection'), t('reportCsvMetric'), t('reportCsvValue')],
    [t('reportCsvMonth'), month, facility],
    [t('reportCsvSummary'), t('reportCollectedPickups'), report.collectedCount],
    [t('reportCsvSummary'), t('reportCollectedKg'), report.totalKg],
    [t('reportCsvSummary'), t('reportIssuedManifests'), report.issuedCount],
    [t('reportCsvSummary'), t('reportCsvOrdersValue'), report.ordersValuePiasters / 100],
    [t('reportCsvSubscription'), t('reportCsvIncluded'), includedKg ?? ''],
    [t('reportCsvSubscription'), t('reportCsvUsed'), includedKg === undefined ? '' : usage.usedKg],
    [t('reportCsvSubscription'), t('reportCsvOverage'), includedKg === undefined ? '' : usage.overage],
    [],
    [t('reportCsvWaste'), t('reportCsvWeight'), t('reportCsvPercent')],
    ...report.waste.map(({ type, kg, percent }) => [t(wasteLabels[type]), kg, Math.round(percent * 10) / 10]),
    [],
    [t('reportCsvPickup'), t('reportCsvDate'), t('reportCsvStatus'), t('reportCsvWeight'), t('reportCsvManifest')],
    ...report.pickups.map(({ pickup, date, actualKg, manifest }) => [pickup.number, date.slice(0, 10), t(statusBadgeMap.pickup[pickup.status].label), actualKg || '', manifest?.manifestNumber ?? '']),
  ];
  const csv = `\ufeff${rows.map((row) => row.map(csvCell).join(',')).join('\r\n')}`;
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `${t('reportCsvFilename')}-${month}.csv`;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
}

function ReportStat({ label, value }: { label: string; value: string }) {
  return <Card className="min-w-0 p-4 sm:p-5">
    <p className="text-xs font-medium leading-5 text-slate-500">{label}</p>
    <p className="mt-2 break-words font-display text-xl font-semibold tabular-nums text-ink-900 sm:text-2xl">{value}</p>
  </Card>;
}

export function ReportsPage() {
  const { locale } = useLocale();
  const numberFormat = new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-GB', { maximumFractionDigits: 1 });
  const [month, setMonth] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  });
  const profileQuery = useProfile();
  const subscriptionQuery = useSubscription();
  const pickupsQuery = usePickups();
  const manifestsQuery = useManifests();
  const ordersQuery = useOrders();
  const plansQuery = usePlans();
  const loading = [profileQuery, subscriptionQuery, pickupsQuery, manifestsQuery, ordersQuery, plansQuery].some((query) => query.isLoading);
  const error = [profileQuery, subscriptionQuery, pickupsQuery, manifestsQuery, ordersQuery, plansQuery].some((query) => query.isError);
  const customerId = profileQuery.data?.id;
  const pickups = useMemo(() => (pickupsQuery.data ?? []).filter(({ customerId: id }) => id === customerId), [pickupsQuery.data, customerId]);
  const manifests = useMemo(() => (manifestsQuery.data ?? []).filter(({ customerId: id }) => id === customerId), [manifestsQuery.data, customerId]);
  const orders = useMemo(() => (ordersQuery.data ?? []).filter(({ customerId: id }) => id === customerId), [ordersQuery.data, customerId]);
  const months = useMemo(() => reportMonths(pickups, manifests, orders), [pickups, manifests, orders]);
  const report = useMemo(() => buildCustomerReport(month, pickups, manifests, orders), [month, pickups, manifests, orders]);
  const subscription = subscriptionQuery.data;
  const plan = plansQuery.data?.find(({ code }) => code === subscription?.packageId)
    ?? (subscription?.currentPackage ? packageToDto(subscription.currentPackage) : undefined);
  const usage = reportSubscriptionUsage(pickups, subscription, plan);
  const monthIndex = months.indexOf(month);
  const retry = () => { void Promise.all([profileQuery.refetch(), subscriptionQuery.refetch(), pickupsQuery.refetch(), manifestsQuery.refetch(), ordersQuery.refetch(), plansQuery.refetch()]); };
  const columns = [
    { key: 'pickup', label: t('reportPickupId'), render: ({ pickup }: ReportPickup) => <Link to={`/app/pickups/${encodeURIComponent(pickup.id)}`} className="font-mono font-semibold text-teal-700 underline-offset-4 hover:underline">{pickup.number}</Link> },
    { key: 'date', label: t('customerPickupDate'), render: ({ date }: ReportPickup) => formatCustomerDate(date) },
    { key: 'status', label: t('customerStatus'), render: ({ pickup }: ReportPickup) => <StatusBadge kind="pickup" status={pickup.status} /> },
    { key: 'weight', label: t('customerWeight'), render: ({ pickup, actualKg }: ReportPickup) => pickup.status === 'collected' || pickup.status === 'completed' ? formatKg(actualKg) : t('reportNoWeight') },
    { key: 'manifest', label: t('customerManifest'), render: ({ manifest }: ReportPickup) => manifest ? <Link to={`/verify/${manifest.verifyCode}`} className="break-all font-mono text-xs text-teal-700 underline-offset-4 hover:underline">{manifest.manifestNumber}</Link> : t('reportNoManifest') },
  ];

  return <div data-report-print className="grid min-w-0 gap-5 sm:gap-7">
    <div className="report-print-title hidden"><strong>MedWaste</strong><h1>{t('customerReports')}</h1><p>{profileQuery.data?.facilityName}</p></div>
    <PageHeader title={t('customerReports')} showTitle={false} subtitle={t('reportSubtitle')} />
    {loading ? <DashboardSkeleton variant="overview" label={t('customerOverviewLoading')} />
      : error ? <ErrorState title={t('reportDataErrorTitle')} description={t('reportDataErrorDescription')} onRetry={retry} />
        : <>
          <div className="report-controls flex flex-wrap items-end justify-between gap-3 rounded-2xl border border-mist-100 bg-white p-3 sm:p-4">
            <div className="flex min-w-0 flex-wrap items-end gap-2">
              <label className="grid min-w-[11rem] gap-1 text-xs font-semibold text-slate-500">
                {t('reportSelectMonth')}
                <select value={month} onChange={(event) => setMonth(event.target.value)} className="h-11 min-w-0 rounded-xl border border-mist-100 bg-white px-3 text-sm font-semibold text-ink-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700">
                  {months.map((option) => <option key={option} value={option}>{monthLabel(option, locale)}</option>)}
                </select>
              </label>
              <div dir="ltr" className="flex gap-1">
                <button type="button" aria-label={t('reportPreviousMonth')} title={t('reportPreviousMonth')} disabled={monthIndex >= months.length - 1} onClick={() => setMonth(months[monthIndex + 1]!)} className="grid h-11 w-11 place-items-center rounded-xl border border-mist-100 text-teal-700 disabled:opacity-35"><FontAwesomeIcon icon={faChevronLeft} /></button>
                <button type="button" aria-label={t('reportNextMonth')} title={t('reportNextMonth')} disabled={monthIndex <= 0} onClick={() => setMonth(months[monthIndex - 1]!)} className="grid h-11 w-11 place-items-center rounded-xl border border-mist-100 text-teal-700 disabled:opacity-35"><FontAwesomeIcon icon={faChevronRight} /></button>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => downloadCsv(month, profileQuery.data?.facilityName ?? '', report, usage, subscription?.status === 'active' ? plan?.includedKgPerMonth : undefined)} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-teal-700 px-3 text-xs font-semibold text-teal-700 hover:bg-mist-100 sm:text-sm"><FontAwesomeIcon icon={faDownload} />{t('reportDownloadCsv')}</button>
              <button type="button" onClick={() => window.print()} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-teal-700 px-3 text-xs font-semibold text-white hover:bg-teal-800 sm:text-sm"><FontAwesomeIcon icon={faPrint} />{t('reportPrintPdf')}</button>
            </div>
          </div>
          <p className="report-month text-sm font-semibold text-slate-500">{monthLabel(month, locale)}</p>
          {!report.hasActivity && <div role="status" className="rounded-2xl border border-mist-100 bg-white px-5 py-8 text-center"><h2 className="font-display text-xl font-semibold text-ink-900">{t('reportNoActivityTitle')}</h2><p className="mt-2 text-sm text-slate-500">{t('reportNoActivityDescription')}</p></div>}
          <section aria-label={t('reportCsvSummary')} className="grid min-w-0 grid-cols-2 gap-3 lg:grid-cols-4">
            <ReportStat label={t('reportCollectedPickups')} value={numberFormat.format(report.collectedCount)} />
            <ReportStat label={t('reportCollectedKg')} value={formatKg(report.totalKg)} />
            <ReportStat label={t('reportIssuedManifests')} value={numberFormat.format(report.issuedCount)} />
            <ReportStat label={t('reportShopOrdersValue')} value={formatMoney(report.ordersValuePiasters / 100)} />
          </section>
          <div className="grid min-w-0 gap-4 xl:grid-cols-2">
            <Card className="min-w-0 p-4 sm:p-6">
              <h2 className="font-display text-xl font-semibold text-ink-900">{t('reportWasteBreakdown')}</h2>
              <p className="mt-1 text-xs text-slate-500">{t('reportWasteBreakdownHint')}</p>
              <div className="mt-5 grid gap-4">{report.waste.map(({ type, kg, percent }) => <div key={type} className="grid gap-1.5">
                <div className="grid gap-0.5 text-sm sm:flex sm:items-center sm:justify-between sm:gap-3"><span className="font-semibold">{t(wasteLabels[type])}</span><span className="text-xs leading-5 tabular-nums text-slate-500 sm:text-sm">{formatKg(kg)} · {t('reportShare').replace('{percent}', numberFormat.format(percent))}</span></div>
                <div role="progressbar" aria-label={t(wasteLabels[type])} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(percent)} className="h-2 overflow-hidden rounded-full bg-mist-100"><div className="h-full rounded-full bg-teal-700" style={{ width: `${Math.min(100, percent)}%` }} /></div>
              </div>)}</div>
            </Card>
            <Card className="min-w-0 p-4 sm:p-6">
              <h2 className="font-display text-xl font-semibold text-ink-900">{t('reportSubscriptionUsage')}</h2>
              <p className="mt-1 text-xs text-slate-500">{t('reportSubscriptionHint')}</p>
              {subscription?.status === 'active' && plan ? <div className="mt-5 grid gap-4">
                {subscription.currentPeriodStart && subscription.currentPeriodEnd && <p className="text-sm text-slate-500">{t('reportPeriodRange').replace('{start}', formatCustomerDate(subscription.currentPeriodStart)).replace('{end}', formatCustomerDate(subscription.currentPeriodEnd))}</p>}
                <p className="font-display text-xl font-semibold tabular-nums text-ink-900">{formatKg(usage.usedKg)} / {formatKg(plan.includedKgPerMonth)}</p>
                <UsageMeter usedKg={usage.usedKg} includedKg={plan.includedKgPerMonth} />
                <p className="text-sm"><span className="text-slate-500">{t('customerEstimatedOverage')}: </span><strong className="text-ink-900">{formatMoney(usage.overage)}</strong></p>
              </div> : <p className="mt-5 text-sm text-slate-500">{t('reportNoActiveSubscription')}</p>}
            </Card>
          </div>
          <section aria-labelledby="report-pickups-title" className="min-w-0 rounded-2xl border border-mist-100 bg-white p-4 sm:p-6">
            <h2 id="report-pickups-title" className="mb-4 font-display text-xl font-semibold text-ink-900">{t('reportPickupHistory')}</h2>
            <ResponsiveTable className="report-pickup-table" caption={t('reportPickupHistory')} columns={columns} rows={report.pickups} rowKey={({ pickup }: ReportPickup) => pickup.id} emptyState={t('reportNoActivityTitle')} />
          </section>
        </>}
  </div>;
}
