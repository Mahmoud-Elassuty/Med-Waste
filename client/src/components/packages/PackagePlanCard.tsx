import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faArrowRight, faChartColumn, faFileCircleCheck, faLocationDot, faWeightHanging } from '@fortawesome/free-solid-svg-icons';
import { Link } from 'react-router-dom';
import { WEEK_START, weekdayLabels, type PackageDTO } from '@medwaste/shared';
import { formatMoney, pluralize } from '../../lib/format';
import { t, type TranslationKey } from '../../lib/i18n';
import { getPackagePickupWeekdays } from '../../lib/packagesCalendar';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Eyebrow } from '../ui/Eyebrow';

const weekdayNameKeys: readonly TranslationKey[] = [
  'packagesWeekdaySunday', 'packagesWeekdayMonday', 'packagesWeekdayTuesday', 'packagesWeekdayWednesday',
  'packagesWeekdayThursday', 'packagesWeekdayFriday', 'packagesWeekdaySaturday',
];
const weekdayOrder = Array.from({ length: 7 }, (_, offset) => (WEEK_START + offset) % 7);
const dayLabels = weekdayLabels();
const featureItems = [
  { key: 'packagesFeatureManifest', icon: faFileCircleCheck },
  { key: 'packagesFeatureReports', icon: faChartColumn },
  { key: 'packagesFeatureTracking', icon: faLocationDot },
] as const;

type PackagePlanCardProps = {
  plan: PackageDTO;
  variant: 'home' | 'details';
  readOnly?: boolean;
};

/** Shared plan card foundation. Home uses the compact overview; the plans page uses the full detail variant. */
export function PackagePlanCard({ plan, variant, readOnly = false }: PackagePlanCardProps) {
  return variant === 'home' ? <HomePlanCard plan={plan} /> : <DetailedPlanCard plan={plan} readOnly={readOnly} />;
}

function HomePlanCard({ plan }: { plan: PackageDTO }) {
  const selectedWeekdays = getPackagePickupWeekdays(plan);
  const selectedIndexes = new Set(selectedWeekdays.map((day) => weekdayOrder.indexOf(day)));
  const pickupNames = selectedWeekdays.map((day) => t(weekdayNameKeys[day]!)).join(', ') || t('packagesNoPickupDays');
  const audience = plan.audience ?? plan.name;

  return <Link
    to={`/packages?plan=${encodeURIComponent(plan.code)}`}
    aria-label={t('homePackagesChoosePlanFor').replace('{plan}', plan.name)}
    data-testid="package-card"
    data-plan-code={plan.code}
    className={`group relative isolate flex h-full min-h-[23rem] flex-col overflow-hidden rounded-3xl border p-5 shadow-sm transition-[transform,box-shadow,border-color] duration-300 hover:-translate-y-1 hover:shadow-xl focus-visible:-translate-y-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500 sm:p-5 lg:p-6 motion-reduce:transform-none motion-reduce:transition-none ${plan.isPopular ? 'border-ink-900 bg-ink-900 text-white shadow-xl ring-1 ring-ink-900/5' : 'border-mist-100 bg-white text-ink-900'}`}
  >
    <span aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 overflow-hidden rounded-3xl">
      <span className="absolute inset-y-[-35%] -left-1/2 w-1/3 rotate-[18deg] bg-gradient-to-r from-transparent via-white/20 to-transparent opacity-0 transition-[left,opacity] duration-700 ease-out group-hover:left-[135%] group-hover:opacity-100 motion-reduce:transition-none" />
    </span>
    <div className={`relative z-10 flex h-full flex-col ${plan.isPopular ? 'items-center text-center' : ''}`}>
      <span className="flex min-h-8 w-full items-start justify-between gap-2">
        <span className={`font-mono text-[9px] font-medium uppercase tracking-[0.18em] ${plan.isPopular ? 'text-mist-100' : 'text-teal-700'}`}>{audience}</span>
        {plan.isPopular && <span className="shrink-0 rounded-full bg-signal-500 px-2.5 py-1 font-mono text-[8px] font-semibold uppercase tracking-[0.12em] text-ink-900">{t('homePackagesPopular')}</span>}
      </span>

      <h3 className="mt-3 font-display text-xl font-semibold leading-[1.02] tracking-[-0.025em] sm:text-[1.35rem]">
        {pluralize(plan.pickupsPerWeek, t('homePackagesPickupSingular'), t('homePackagesPickupPlural'))}<span className="block">/ {t('homePackagesWeek')}</span>
      </h3>

    <span className="mt-5 w-full max-w-[18rem]" role="group" aria-label={t('homePackagesIllustrativeDays')} data-testid="package-weekday-row">
      <span aria-hidden="true" className="grid grid-cols-7 gap-1.5">
        {dayLabels.map((day, index) => <span key={`${day}-${index}`} className="grid justify-items-center gap-1" data-testid="package-weekday" data-day-index={index}>
          <span
            data-testid="package-day-dot"
            data-selected={selectedIndexes.has(index)}
            className={`h-3.5 w-3.5 rounded-full border ${selectedIndexes.has(index)
              ? plan.isPopular ? 'border-signal-500 bg-signal-500 ring-2 ring-signal-500/20' : 'border-teal-500 bg-teal-500 ring-2 ring-teal-500/15'
              : plan.isPopular ? 'border-white/25 bg-transparent' : 'border-mist-100 bg-white'}`}
          />
          <span className={`font-mono text-[8px] uppercase ${plan.isPopular ? 'text-mist-100' : 'text-slate-500'}`} data-testid="package-weekday-label">{day}</span>
        </span>)}
      </span>
      <span className="sr-only">{t('packagesPlanDaysAria').replace('{days}', pickupNames)}</span>
    </span>

    <span className={`mt-5 flex w-full items-center justify-center gap-2 text-xs ${plan.isPopular ? 'text-mist-100' : 'text-slate-500'}`}>
      <FontAwesomeIcon icon={faWeightHanging} aria-hidden="true" className={`transition-transform duration-200 group-hover:rotate-6 group-hover:scale-110 motion-reduce:transition-none ${plan.isPopular ? 'text-signal-500' : 'text-teal-500'}`} />
      <span>{t('homePackagesUpTo')} <strong className={plan.isPopular ? 'font-semibold text-white' : 'font-semibold text-ink-900'}>{new Intl.NumberFormat('en-EG').format(plan.includedKgPerMonth)} {t('homePackagesKgPerMonth')}</strong></span>
    </span>

    <span className={`mt-auto w-full border-t pt-4 ${plan.isPopular ? 'mt-5 border-white/15' : 'mt-5 border-mist-100'}`}>
      <span className="font-display text-[1.6rem] font-semibold leading-none tracking-[-0.04em]">{formatMoney(plan.priceMonthly)}</span>
      <span className={`mt-1.5 block text-[10px] ${plan.isPopular ? 'text-mist-100' : 'text-slate-500'}`}>{t('homePackagesPerMonth')}</span>
      {plan.isPopular && <span aria-hidden="true" className="mt-5 inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-full bg-signal-500 px-4 text-xs font-semibold text-ink-900 shadow-sm transition-[transform,box-shadow] duration-200 group-hover:shadow-md group-focus-visible:shadow-md motion-reduce:transition-none">{t('homePackagesChoosePlan')}<FontAwesomeIcon icon={faArrowRight} className="transition-transform duration-200 group-hover:translate-x-1 motion-reduce:transition-none" /></span>}
    </span>
    </div>
  </Link>;
}

function DetailedPlanCard({ plan, readOnly }: { plan: PackageDTO; readOnly?: boolean }) {
  const selectedWeekdays = getPackagePickupWeekdays(plan);
  const pickupNames = selectedWeekdays.map((day) => t(weekdayNameKeys[day]!)).join(', ') || t('packagesNoPickupDays');
  const cardStyle = plan.isPopular
    ? 'border-ink-900 bg-ink-900 text-white shadow-xl ring-1 ring-ink-900/5'
    : 'border-mist-100 bg-white text-ink-900';

  return <Card data-testid="package-plan-card" data-plan-code={plan.code} className={`group relative isolate flex h-full flex-col overflow-hidden rounded-3xl p-0 shadow-sm transition-[transform,box-shadow,border-color] duration-300 hover:-translate-y-1 hover:shadow-xl ${cardStyle} motion-reduce:transform-none motion-reduce:transition-none`}>
    <span aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 overflow-hidden rounded-3xl">
      <span className="absolute inset-y-[-35%] -left-1/2 w-1/3 rotate-[18deg] bg-gradient-to-r from-transparent via-white/20 to-transparent opacity-0 transition-[left,opacity] duration-700 ease-out group-hover:left-[135%] group-hover:opacity-100 motion-reduce:transition-none" />
    </span>
    <article aria-labelledby={`plan-${plan.code}-title`} className={`relative z-10 flex h-full flex-col p-6 sm:p-8 ${plan.isPopular ? 'items-center text-center' : ''}`}>
      <div className="flex min-h-6 items-start justify-between gap-3">
        <Eyebrow className={plan.isPopular ? 'text-mist-100' : 'text-teal-700'}>{plan.audience ?? plan.name}</Eyebrow>
        {plan.isPopular && <span className="rounded-full bg-signal-500 px-3 py-1 font-mono text-[9px] font-semibold uppercase tracking-widest text-ink-900">{t('homePackagesPopular')}</span>}
      </div>
      <h2 id={`plan-${plan.code}-title`} className={`mt-2 font-display text-3xl font-semibold ${plan.isPopular ? 'text-white' : 'text-ink-900'}`}>{plan.name}</h2>
      <div className="mt-5 flex flex-wrap items-baseline gap-x-2">
        <span className={`font-display text-5xl font-semibold tracking-tight sm:text-[3.5rem] ${plan.isPopular ? 'text-white' : 'text-ink-900'}`}>{new Intl.NumberFormat('en-US').format(plan.priceMonthly)}</span>
        <span className={plan.isPopular ? 'text-xs text-mist-100' : 'text-xs text-slate-500'}>{t('packagesCurrency')} / {t('homePackagesPerMonth')}</span>
      </div>
      <div className="mt-5">
        <div aria-hidden="true" className="grid grid-cols-7 gap-1">
          {weekdayOrder.map((weekday, index) => {
            const selected = selectedWeekdays.includes(weekday);
            return <div key={weekday} data-testid="plan-weekday" data-weekday={weekday} data-selected={selected} className="grid justify-items-center gap-1.5">
              <span className={`h-3.5 w-3.5 rounded-full border ${selected ? plan.isPopular ? 'border-signal-500 bg-signal-500' : 'border-teal-700 bg-teal-700' : plan.isPopular ? 'border-white/20 bg-transparent' : 'border-mist-100 bg-white'}`} />
              <span className={`font-mono text-[9px] ${plan.isPopular ? 'text-mist-100' : 'text-slate-500'}`}>{dayLabels[index]}</span>
            </div>;
          })}
        </div>
        <span className="sr-only">{t('packagesPlanDaysAria').replace('{days}', pickupNames)}</span>
      </div>
      <dl className={`mt-6 grid w-full divide-y ${plan.isPopular ? 'divide-white/10' : 'divide-mist-100'} border-y ${plan.isPopular ? 'border-white/10' : 'border-mist-100'}`}>
        <PlanDetail label={t('packagesIncludedWeight')} value={`${plan.includedKgPerMonth} ${t('packagesKgUnit')}`} inverse={plan.isPopular} />
        <PlanDetail label={t('packagesPickupsPerWeek')} value={String(plan.pickupsPerWeek)} inverse={plan.isPopular} />
        <PlanDetail label={t('packagesOveragePerKg')} value={t('packagesOverageValue').replace('{price}', new Intl.NumberFormat('en-US').format(plan.overagePricePerKg))} inverse={plan.isPopular} />
      </dl>
      <ul aria-label={t('packagesFeaturesLabel')} className={`mt-5 grid grid-cols-3 gap-2 text-center text-xs ${plan.isPopular ? 'text-mist-100' : 'text-slate-500'}`}>
        {featureItems.map(({ key, icon }) => <li key={key} className="flex items-center justify-center gap-1.5">
          <FontAwesomeIcon icon={icon} aria-hidden="true" className={plan.isPopular ? 'text-teal-300' : 'text-teal-700'} />
          <span>{t(key)}</span>
        </li>)}
      </ul>
      {!readOnly && <Button to={`/register?plan=${encodeURIComponent(plan.code)}`} size="md" variant={plan.isPopular ? 'primary' : 'outline'} trailingIcon={plan.isPopular ? faArrowRight : undefined} className={`mt-6 w-full ${plan.isPopular ? 'text-ink-900' : 'border-ink-900 text-ink-900 hover:bg-white-50'}`}>
        {t('packagesSubscribe')}
      </Button>}
    </article>
  </Card>;
}

function PlanDetail({ label, value, inverse }: { label: string; value: string; inverse: boolean }) {
  return <div className="flex items-center justify-between gap-3 py-3 text-sm">
    <dt className={inverse ? 'text-mist-100' : 'text-slate-500'}>{label}</dt>
    <dd className="font-semibold">{value}</dd>
  </div>;
}
