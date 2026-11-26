import { useEffect, useMemo, useRef, useState } from 'react';
import { faArrowRight, faPen } from '@fortawesome/free-solid-svg-icons';
import { useSearchParams } from 'react-router-dom';
import { adminPackagePatchInputSchema, piastersToEgp, WEEK_START, weekdayLabels, type Package, type PackageDTO } from '@medwaste/shared';
import { PackagePlanCard } from '../../../components/packages/PackagePlanCard';
import { Card, DashboardSkeleton, ErrorState, PageHeader, PickupDayDots } from '../../../components/dashboard';
import { Button } from '../../../components/ui/Button';
import { Drawer, Modal } from '../../../components/ui/Modal';
import { Input } from '../../../components/ui/Input';
import { useToast } from '../../../components/ui/Toast';
import { useAdminCustomerSubscriptions, useAdminPackages, useUpdateAdminPackage } from '../../../hooks/useAdminPickups';
import { formatMoney } from '../../../lib/format';
import { t } from '../../../lib/i18n';

const weekdayNameKeys = ['packagesWeekdaySunday', 'packagesWeekdayMonday', 'packagesWeekdayTuesday', 'packagesWeekdayWednesday', 'packagesWeekdayThursday', 'packagesWeekdayFriday', 'packagesWeekdaySaturday'] as const;
const packageDayOrder = Array.from({ length: 7 }, (_, offset) => (WEEK_START + offset) % 7);
const packageDayLabels = weekdayLabels();
export const packageVisibilityChipClassNames = {
  visible: 'rounded-full border border-teal-700/20 bg-mist-100 px-3 py-1 text-xs font-semibold text-ink-900',
  hidden: 'rounded-full border border-mist-100 bg-white-50 px-3 py-1 text-xs font-semibold text-slate-500',
} as const;
export const packagePopularChipClassName = 'rounded-full bg-signal-500 px-3 py-1 font-mono text-[9px] font-semibold uppercase text-ink-900';

interface EditValues {
  name: string; audience: string; price: string; includedKg: string; pickups: string; overage: string;
  pickupWeekdays: number[]; popular: boolean; visible: boolean;
}
type PackageErrors = Partial<Record<keyof EditValues, string>>;

function valuesFor(pkg: Package): EditValues {
  return { name: pkg.name, audience: pkg.audience ?? pkg.name, price: String(piastersToEgp(pkg.priceMonthlyPiasters)), includedKg: String(pkg.includedKgPerMonth), pickups: String(pkg.pickupsPerWeek), overage: String(piastersToEgp(pkg.overagePricePerKgPiasters)), pickupWeekdays: [...pkg.pickupWeekdays], popular: pkg.isPopular, visible: pkg.isActive };
}

function asPreview(pkg: Package, values: EditValues): PackageDTO {
  return { code: pkg.code, name: values.name || pkg.name, audience: values.audience || values.name || pkg.name,
    priceMonthly: Number(values.price) || 0, includedKgPerMonth: Number(values.includedKg) || 0, pickupsPerWeek: Number(values.pickups) || 1,
    overagePricePerKg: Number(values.overage) || 0, extraPickupPrice: piastersToEgp(pkg.extraPickupPricePiasters), description: pkg.description,
    features: pkg.features, isPopular: values.popular, sortOrder: pkg.sortOrder, pickupWeekdays: values.pickupWeekdays };
}

function PlanSwitch({ checked, label, help, onChange }: { checked: boolean; label: string; help: string; onChange: (checked: boolean) => void }) {
  return <div className="flex min-w-0 items-center justify-between gap-4 rounded-xl border border-mist-100 p-4">
    <div className="min-w-0"><p className="font-semibold text-ink-900">{label}</p><p className="mt-1 text-xs leading-5 text-slate-500">{help}</p></div>
    <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)} className={`relative h-7 w-12 shrink-0 rounded-full border p-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500 ${checked ? 'border-teal-700 bg-teal-700' : 'border-slate-500 bg-white-50'}`}>
      <span className={`block h-5 w-5 rounded-full bg-white shadow-sm transition-transform motion-reduce:transition-none ${checked ? 'translate-x-5' : ''}`} />
    </button>
  </div>;
}

function PackageEditDrawer({ pkg, subscribers, onClose }: { pkg: Package; subscribers: number; onClose: () => void }) {
  const mutation = useUpdateAdminPackage();
  const toast = useToast();
  const [values, setValues] = useState(() => valuesFor(pkg));
  const [errors, setErrors] = useState<PackageErrors>({});
  const [summaryVisible, setSummaryVisible] = useState(false);
  const [pendingPricePatch, setPendingPricePatch] = useState<ReturnType<typeof adminPackagePatchInputSchema.parse> | null>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const summaryRef = useRef<HTMLDivElement>(null);
  const baseline = useMemo(() => JSON.stringify(valuesFor(pkg)), [pkg]);
  const dirty = JSON.stringify(values) !== baseline;
  const preview = asPreview(pkg, values);
  const set = <K extends keyof EditValues>(field: K, value: EditValues[K]) => setValues((current) => ({ ...current, [field]: value }));

  useEffect(() => {
    if (!dirty) return;
    const prevent = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', prevent);
    return () => window.removeEventListener('beforeunload', prevent);
  }, [dirty]);
  useEffect(() => { if (summaryVisible) summaryRef.current?.focus(); }, [summaryVisible]);

  const requestClose = () => { if (dirty) setConfirmDiscard(true); else onClose(); };
  const buildPatch = () => ({
    name: values.name, audience: values.audience,
    priceMonthlyPiasters: Math.round(Number(values.price) * 100), includedKgPerMonth: Number(values.includedKg),
    pickupsPerWeek: Number(values.pickups), overagePricePerKgPiasters: Math.round(Number(values.overage) * 100),
    pickupWeekdays: values.pickupWeekdays, isPopular: values.popular, isActive: values.visible,
  });
  const save = async (patch: ReturnType<typeof adminPackagePatchInputSchema.parse>) => {
    try { await mutation.mutateAsync({ id: pkg.id, input: patch }); toast.success(t('adminPackagesSaved')); onClose(); }
    catch { toast.error(t('adminPackagesSaveError')); }
  };
  const submit = () => {
    setErrors({}); setSummaryVisible(false);
    const parsed = adminPackagePatchInputSchema.safeParse(buildPatch());
    if (!parsed.success) {
      const next: PackageErrors = {};
      for (const issue of parsed.error.issues) {
        const field = issue.path[0];
        if (field === 'pickupWeekdays') next.pickupWeekdays = t('adminPackagesSelectDays').replace('{count}', String(values.pickups));
        else if (field === 'name') next.name = t('adminPackagesNameRequired');
        else if (field === 'audience') next.audience = t('adminPackagesAudienceRequired');
        else if (field === 'priceMonthlyPiasters') next.price = t('adminPackagesPriceInvalid');
        else if (field === 'includedKgPerMonth') next.includedKg = t('adminPackagesKgInvalid');
        else if (field === 'pickupsPerWeek') next.pickups = t('adminPackagesPickupsInvalid');
        else if (field === 'overagePricePerKgPiasters') next.overage = t('adminPackagesOverageInvalid');
      }
      setErrors(next); setSummaryVisible(true); return;
    }
    if (parsed.data.priceMonthlyPiasters !== pkg.priceMonthlyPiasters) setPendingPricePatch(parsed.data);
    else void save(parsed.data);
  };
  const errorMessages = Object.values(errors).filter((value): value is string => Boolean(value));
  const numberInput = (field: 'price' | 'includedKg' | 'pickups' | 'overage', label: string, min: number, max: number, step = 1) =>
    <Input type="number" inputMode="decimal" min={min} max={max} step={step} label={label} value={values[field]} error={errors[field]} onChange={(event) => set(field, event.target.value)} />;

  return <>
    <Drawer open onOpenChange={(open) => { if (!open) requestClose(); }} title={t('adminPackagesEditTitle').replace('{name}', pkg.name)} side="right" className="!w-full sm:!w-[560px] sm:!max-w-none gap-0 p-0">
      <p className="sr-only">{t('adminPackagesEditTitle').replace('{name}', pkg.name)}</p>
      <div className="grid min-w-0 gap-5 overflow-y-auto px-5 pb-5 sm:px-6">
        <div role="note" className="rounded-xl border border-mist-100 bg-white-50 p-3 text-sm text-ink-900">{t('adminPackagesChangesApply').replace('{count}', String(subscribers))}</div>
        {summaryVisible && errorMessages.length > 0 && <div ref={summaryRef} tabIndex={-1} role="alert" aria-label={t('settingsErrorSummary')} className="rounded-xl border border-status-missed/25 bg-white-50 p-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-signal-500"><p className="font-semibold text-ink-900">{t('settingsErrorSummary')}</p><ul className="mt-2 list-disc pl-5 text-sm text-slate-500">{errorMessages.map((message) => <li key={message}>{message}</li>)}</ul></div>}
        <div className="grid min-w-0 gap-4 sm:grid-cols-2">
          <Input label={t('adminPackagesName')} value={values.name} error={errors.name} onChange={(event) => set('name', event.target.value)} />
          <Input label={t('adminPackagesAudienceLabel')} value={values.audience} error={errors.audience} onChange={(event) => set('audience', event.target.value)} />
          {numberInput('price', t('adminPackagesPrice'), 0.01, 10000000, 0.01)}
          {numberInput('includedKg', t('adminPackagesKg'), 1, 100000)}
          {numberInput('pickups', t('adminPackagesPickups'), 1, 7)}
          {numberInput('overage', t('adminPackagesOverageRate'), 0, 10000000, 0.01)}
        </div>
        <fieldset className="grid min-w-0 gap-3" aria-describedby={errors.pickupWeekdays ? 'package-days-help package-days-error' : 'package-days-help'}>
          <legend className="font-semibold text-ink-900">{t('adminPackagesPickupDays')}</legend>
          <p id="package-days-help" className="text-xs leading-5 text-slate-500">{t('adminPackagesDayHelp')}</p>
          <div role="group" aria-label={t('adminPackagesPickupDays')} className="grid grid-cols-4 gap-2 sm:grid-cols-7">
            {packageDayOrder.map((weekday, index) => {
              const selected = values.pickupWeekdays.includes(weekday);
              return <button key={weekday} type="button" aria-label={t(weekdayNameKeys[weekday]!)} aria-pressed={selected} onClick={() => set('pickupWeekdays', selected ? values.pickupWeekdays.filter((item) => item !== weekday) : [...values.pickupWeekdays, weekday].sort((a, b) => ((a - 6 + 7) % 7) - ((b - 6 + 7) % 7)))} className={`min-h-11 rounded-xl border text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500 ${selected ? 'border-teal-700 bg-mist-100 text-ink-900' : 'border-mist-100 bg-white text-slate-500'}`}>{packageDayLabels[index]}</button>;
            })}
          </div>
          {errors.pickupWeekdays && <p id="package-days-error" className="text-sm font-medium text-status-missed">{errors.pickupWeekdays}</p>}
        </fieldset>
        <div className="grid gap-3">
          <PlanSwitch checked={values.popular} label={t('adminPackagesPopularSwitch')} help={t('adminPackagesPopularHelp')} onChange={(value) => set('popular', value)} />
          <PlanSwitch checked={values.visible} label={t('adminPackagesVisibleSwitch')} help={t('adminPackagesVisibleHelp')} onChange={(value) => set('visible', value)} />
        </div>
        <section aria-label={t('adminPackagesPreview')} className="grid min-w-0 gap-3"><h3 className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">{t('adminPackagesPreview')}</h3><PackagePlanCard plan={preview} variant="details" readOnly /></section>
      </div>
      <div className="sticky bottom-0 flex flex-wrap justify-end gap-3 border-t border-mist-100 bg-white p-4 sm:px-6">
        <Button type="button" variant="outline" onClick={requestClose}>{t('adminPackagesCancel')}</Button>
        <Button type="button" disabled={mutation.isPending || !dirty} loading={mutation.isPending} onClick={submit}>{t('adminPackagesSave')}</Button>
      </div>
    </Drawer>
    <Modal open={Boolean(pendingPricePatch)} onOpenChange={(open) => { if (!open) setPendingPricePatch(null); }} title={t('adminPackagesPriceConfirmTitle')} description={t('adminPackagesPriceConfirmDescription')} footer={<div className="flex flex-wrap justify-end gap-3"><Button type="button" variant="outline" onClick={() => setPendingPricePatch(null)}>{t('adminPackagesCancel')}</Button><Button type="button" loading={mutation.isPending} onClick={() => { if (pendingPricePatch) void save(pendingPricePatch); setPendingPricePatch(null); }}>{t('adminPackagesSave')}</Button></div>}><p className="sr-only">{t('adminPackagesPriceConfirmDescription')}</p></Modal>
    <Modal open={confirmDiscard} onOpenChange={setConfirmDiscard} title={t('adminPackagesUnsavedTitle')} description={t('adminPackagesUnsavedDescription')} footer={<div className="flex flex-wrap justify-end gap-3"><Button type="button" variant="outline" onClick={() => setConfirmDiscard(false)}>{t('adminPackagesKeepEditing')}</Button><Button type="button" onClick={() => { setConfirmDiscard(false); onClose(); }}>{t('adminPackagesDiscard')}</Button></div>}><p className="sr-only">{t('adminPackagesUnsavedDescription')}</p></Modal>
  </>;
}

export function PackagesPage() {
  const [searchParams] = useSearchParams();
  const packagesQuery = useAdminPackages();
  const subscriptionsQuery = useAdminCustomerSubscriptions();
  const [editing, setEditing] = useState<Package | null>(null);
  const forced = import.meta.env.DEV ? searchParams.get('state') : null;
  const subscribersByPackage = new Map<string, number>();
  for (const subscription of subscriptionsQuery.data ?? []) if (subscription.status === 'active') subscribersByPackage.set(subscription.packageId, (subscribersByPackage.get(subscription.packageId) ?? 0) + 1);
  const retry = () => { void Promise.all([packagesQuery.refetch(), subscriptionsQuery.refetch()]); };
  const loading = forced === 'loading' || (forced !== 'error' && (packagesQuery.isLoading || subscriptionsQuery.isLoading));
  const error = forced === 'error' || packagesQuery.isError || subscriptionsQuery.isError;
  const packages = packagesQuery.data ?? [];
  return <div className="mx-auto grid w-full max-w-[1440px] min-w-0 gap-5 sm:gap-6">
    <PageHeader title={t('adminPackagesTitle')} subtitle={t('adminPackagesSubtitle')} showTitle={false} />
    {loading ? <DashboardSkeleton variant="cards" label={t('adminPackagesLoading')} /> : error ? <ErrorState title={t('adminPackagesError')} description={t('adminPackagesErrorDescription')} retryLabel={t('customerRetry')} onRetry={retry} /> :
      <section aria-label={t('adminPackagesTitle')} className="grid min-w-0 gap-4 lg:grid-cols-3">
        {packages.slice().sort((a, b) => a.sortOrder - b.sortOrder).map((pkg) => {
          const count = subscribersByPackage.get(pkg.code) ?? 0;
          const dto: PackageDTO = { code: pkg.code, name: pkg.name, audience: pkg.audience, pickupsPerWeek: pkg.pickupsPerWeek, includedKgPerMonth: pkg.includedKgPerMonth, priceMonthly: piastersToEgp(pkg.priceMonthlyPiasters), overagePricePerKg: piastersToEgp(pkg.overagePricePerKgPiasters), extraPickupPrice: piastersToEgp(pkg.extraPickupPricePiasters), description: pkg.description, features: pkg.features, isPopular: pkg.isPopular, sortOrder: pkg.sortOrder, pickupWeekdays: pkg.pickupWeekdays };
          return <Card key={pkg.id} className={`grid min-w-0 gap-5 ${pkg.isPopular ? 'border-teal-700 ring-1 ring-teal-700/20' : ''}`}>
            <div className="flex min-w-0 items-start justify-between gap-3"><div className="min-w-0"><p className="font-mono text-[10px] uppercase tracking-[0.14em] text-slate-500">{pkg.audience ?? pkg.name}</p><h2 className="mt-1 break-words font-display text-2xl font-semibold text-ink-900">{pkg.name}</h2></div><div className="flex flex-wrap justify-end gap-2">{pkg.isPopular && <span className={packagePopularChipClassName}>{t('adminPackagesPopular')}</span>}<span className={pkg.isActive ? packageVisibilityChipClassNames.visible : packageVisibilityChipClassNames.hidden}>{t(pkg.isActive ? 'adminPackagesVisible' : 'adminPackagesHidden')}</span></div></div>
            <p className="font-display text-3xl font-semibold text-ink-900">{formatMoney(dto.priceMonthly)}<span className="ml-1 font-sans text-xs font-normal text-slate-500">/ {t('homePackagesPerMonth')}</span></p>
            <dl className="grid gap-3 border-y border-mist-100 py-4 text-sm"><div className="flex justify-between gap-3"><dt className="text-slate-500">{t('adminPackagesIncludedKg')}</dt><dd className="font-semibold text-ink-900">{pkg.includedKgPerMonth} kg</dd></div><div className="flex justify-between gap-3"><dt className="text-slate-500">{t('adminPackagesPickupsWeek')}</dt><dd className="font-semibold text-ink-900">{pkg.pickupsPerWeek}</dd></div><div className="flex justify-between gap-3"><dt className="text-slate-500">{t('adminPackagesOverage')}</dt><dd className="font-semibold text-ink-900">{formatMoney(dto.overagePricePerKg)} / kg</dd></div></dl>
            <div className="grid gap-2"><p className="text-xs font-semibold text-slate-500">{t('adminPackagesPickupDays')}</p><PickupDayDots plan={dto} /></div>
            <div className="flex min-w-0 flex-wrap items-center justify-between gap-3 border-t border-mist-100 pt-4"><p className="text-sm text-slate-500">{t('adminPackagesSubscribers').replace('{count}', String(count))}</p><Button to={`/admin/customers?package=${encodeURIComponent(pkg.code)}&status=active`} variant="ghost" trailingIcon={faArrowRight} className="min-h-11 px-1">{t('adminPackagesViewCustomers')}</Button></div>
            <Button type="button" variant="outline" leadingIcon={faPen} onClick={() => setEditing(pkg)}>{t('adminPackagesEdit')}</Button>
          </Card>;
        })}
      </section>}
    {editing && <PackageEditDrawer key={`${editing.id}-${editing.priceMonthlyPiasters}`} pkg={editing} subscribers={subscribersByPackage.get(editing.code) ?? 0} onClose={() => setEditing(null)} />}
  </div>;
}
