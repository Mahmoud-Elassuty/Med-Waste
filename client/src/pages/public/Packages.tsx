import { useEffect, useId, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faArrowRight,
  faCalendarCheck,
  faCircleCheck,
  faFileCircleCheck,
  faLocationDot,
  faTriangleExclamation,
} from '@fortawesome/free-solid-svg-icons';
import { WEEK_START, weekdayLabels, type PackageDTO } from '@medwaste/shared';
import { getActiveLocale, t } from '../../lib/i18n';
import { useLocale } from '../../lib/i18n/LocaleProvider';
import { usePackages } from '../../hooks';
import { formatMonthTitle, buildMonthGrid, countMonthlyPickups, getPackagePickupWeekdays } from '../../lib/packagesCalendar';
import { calculateEstimatedMonthlyCost } from '../../lib/pricing';
import { PackagePlanCard } from '../../components/packages/PackagePlanCard';
import { CompactPlanCard } from '../../components/packages/CompactPlanCard';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Container } from '../../components/ui/Container';
import { EmptyState } from '../../components/ui/EmptyState';
import { Eyebrow } from '../../components/ui/Eyebrow';
import { Skeleton } from '../../components/ui/Skeleton';
import { Breadcrumbs } from '../../components/ui/Breadcrumbs';
import { CtaSection } from './HomeSections';
import { HoverLift, Presence, Reveal, RevealGroup, RevealItem } from '../../lib/motion/primitives';

const weekOrder = Array.from({ length: 7 }, (_, offset) => (WEEK_START + offset) % 7);
const dayInitials = weekdayLabels();
const weekdayNameKeys = [
  'packagesWeekdaySunday', 'packagesWeekdayMonday', 'packagesWeekdayTuesday', 'packagesWeekdayWednesday',
  'packagesWeekdayThursday', 'packagesWeekdayFriday', 'packagesWeekdaySaturday',
] as const;
const steps = [
  { key: 'packagesStepSubscribe', icon: faFileCircleCheck },
  { key: 'packagesStepSchedule', icon: faCalendarCheck },
  { key: 'packagesStepProof', icon: faLocationDot },
] as const;

type ForcedState = 'loading' | 'empty' | 'error';

export function PackagesPage({ now: injectedNow }: { now?: Date }) {
  const { locale } = useLocale();
  const [searchParams] = useSearchParams();
  const { data, isLoading, isError, refetch } = usePackages();
  const forcedState = import.meta.env.VITE_USE_MOCK === 'true' ? searchParams.get('state') as ForcedState | null : null;
  const plans = data ?? [];
  const currentMonth = injectedNow ?? new Date();
  const requestedPlanCode = searchParams.get('plan');
  const [selectedCode, setSelectedCode] = useState(() => requestedPlanCode ?? 'standard');
  const selectedPlan = plans.find(({ code }) => code === selectedCode) ?? plans[0];
  const [expectedKg, setExpectedKg] = useState(80);

  useEffect(() => {
    if (requestedPlanCode) setSelectedCode(requestedPlanCode);
  }, [requestedPlanCode]);

  useEffect(() => {
    if (selectedPlan) setExpectedKg(selectedPlan.includedKgPerMonth * 0.8);
  }, [selectedPlan?.code, selectedPlan?.includedKgPerMonth]);

  const sortedPlans = useMemo(() => [...plans].sort((a, b) => a.sortOrder - b.sortOrder), [plans]);
  const effectiveLoading = forcedState === 'loading' || (forcedState !== 'empty' && forcedState !== 'error' && isLoading);
  const effectiveError = forcedState === 'error' || (forcedState !== 'loading' && forcedState !== 'empty' && isError);
  const effectiveEmpty = forcedState === 'empty' || (!effectiveLoading && !effectiveError && sortedPlans.length === 0);
  const pickupWeekdays = selectedPlan ? getPackagePickupWeekdays(selectedPlan) : [];
  const calendar = selectedPlan ? buildMonthGrid(currentMonth, pickupWeekdays) : [];
  const monthlyPickupCount = selectedPlan ? countMonthlyPickups(currentMonth, pickupWeekdays) : 0;
  const overage = selectedPlan ? Math.max(0, expectedKg - selectedPlan.includedKgPerMonth) : 0;
  const estimatedCost = selectedPlan
    ? calculateEstimatedMonthlyCost(selectedPlan.priceMonthly, expectedKg, selectedPlan.includedKgPerMonth, selectedPlan.overagePricePerKg)
    : 0;
  const currencyAmount = new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-US').format(estimatedCost);

  return <div className="overflow-x-clip bg-white text-ink-900">
    <PageHeader />

    {effectiveLoading
      ? <PackagesLoading />
      : effectiveError
        ? <PackagesError onRetry={() => { void refetch(); }} />
        : effectiveEmpty
          ? <PackagesEmpty />
          : selectedPlan && <>
            <section aria-label={t('packagesOptionsLabel')} className="relative pb-20 pt-6 sm:pt-8 lg:pb-24 lg:pt-10">
              <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-2/3 bg-gradient-to-b from-emerald-50/60 to-white" />
              <Container>
                <RevealGroup className="grid grid-cols-3 items-stretch gap-2 sm:gap-5 lg:gap-6">
                  {sortedPlans.map((plan) => <RevealItem key={plan.code} direction="right" className="min-w-0"><div className="h-full sm:hidden"><CompactPlanCard plan={plan} subscribe /></div><div className="hidden h-full sm:block"><HoverLift><PackagePlanCard plan={plan} variant="details" /></HoverLift></div></RevealItem>)}
                </RevealGroup>
              </Container>
            </section>
            <PlanPreview
              plans={sortedPlans}
              selectedPlan={selectedPlan}
              onSelectPlan={(plan) => setSelectedCode(plan.code)}
              now={currentMonth}
              expectedKg={expectedKg}
              onExpectedKgChange={setExpectedKg}
              calendar={calendar}
              monthlyPickupCount={monthlyPickupCount}
              overage={overage}
              estimatedCost={currencyAmount}
            />
          </>}

    <CtaSection
      sectionId="packages-custom-cta"
      headingId="packages-custom-cta-heading"
      backgroundImage="/images/packages-custom-facility.png"
      eyebrowKey="packagesCustomEyebrow"
      headingKey="packagesCustomHeading"
      lineKey={null}
      primaryLabelKey="packagesTalkToUs"
      primaryTo="/contact"
      primaryTrailingIcon={faArrowRight}
      secondaryLabelKey={null}
    />
    <StepsStrip />
    {import.meta.env.VITE_FEATURE_AI === 'true' && <div className="pb-12 text-center">
      <button type="button" aria-label={t('packagesAskAssistant')} className="inline-flex items-center gap-2 rounded px-3 py-2 text-sm font-semibold text-teal-700 underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink-900">
        <FontAwesomeIcon icon={faArrowRight} aria-hidden="true" />{t('packagesAskAssistant')}
      </button>
    </div>}
  </div>;
}

function PageHeader() {
  return <section className="relative isolate overflow-hidden bg-[radial-gradient(circle_at_10%_30%,rgba(45,131,130,0.14),transparent_32%),radial-gradient(circle_at_90%_75%,rgba(248,199,54,0.14),transparent_28%),linear-gradient(180deg,#f7fbf9,#ffffff)]">
    <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-32 -z-10 h-96 w-96 rounded-full border-[32px] border-teal-700/[0.04]" />
    <Container className="pb-8 pt-10 sm:pt-12 lg:pb-10 lg:pt-14">
    <Breadcrumbs label={t('packagesBreadcrumbLabel')} items={[
      { label: t('packagesBreadcrumbHome'), to: '/' },
      { label: t('packagesBreadcrumbCurrent') },
    ]} />
    <Reveal mount className="mt-7 text-center sm:mt-8">
      <span aria-hidden="true" className="mx-auto mb-5 block h-1 w-16 rounded-full bg-signal-500" />
      <h1 className="mx-auto max-w-3xl font-display text-[clamp(2rem,4.2vw,3.75rem)] font-semibold leading-[1.06] tracking-[-0.05em] text-ink-900">{t('packagesPageTitle')}</h1>
      <p className="mx-auto mt-4 max-w-3xl text-sm leading-6 text-slate-500 sm:text-base">{t('claim_packagesManifestSubline')}</p>
    </Reveal>
    </Container>
  </section>;
}

function PlanPreview({
  plans,
  selectedPlan,
  onSelectPlan,
  now,
  expectedKg,
  onExpectedKgChange,
  calendar,
  monthlyPickupCount,
  overage,
  estimatedCost,
}: {
  plans: PackageDTO[];
  selectedPlan: PackageDTO;
  onSelectPlan: (plan: PackageDTO) => void;
  now: Date;
  expectedKg: number;
  onExpectedKgChange: (kg: number) => void;
  calendar: ReturnType<typeof buildMonthGrid>;
  monthlyPickupCount: number;
  overage: number;
  estimatedCost: string;
}) {
  const includedKg = selectedPlan.includedKgPerMonth;
  const clipId = useId().replace(/:/g, '');
  const overCapacity = overage > 0;
  const fillRatio = includedKg > 0 ? Math.min(expectedKg / includedKg, 1) : expectedKg > 0 ? 1 : 0;
  const fillHeight = Math.round(fillRatio * 92);
  const fillY = 146 - fillHeight;
  const monthTitle = formatMonthTitle(now, getActiveLocale() === 'ar' ? 'ar-EG' : 'en-US');
  const calendarLabel = t('packagesCalendarLabel').replace('{month}', monthTitle);
  const monthlyCount = t('packagesMonthlyPickupCount').replace('{count}', String(monthlyPickupCount));
  const status = overCapacity
    ? t('packagesOverPlan').replace('{kg}', String(overage))
    : t('packagesFitsPlan').replace('{kg}', String(includedKg - expectedKg));

  return <section aria-labelledby="packages-preview-heading" className="bg-[radial-gradient(circle_at_90%_15%,rgba(45,131,130,0.10),transparent_35%),linear-gradient(180deg,#f7faf8,#f1f7f5)] py-14 sm:py-16 lg:py-20">
    <Container>
      <Reveal className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div><Eyebrow className="mb-3 text-teal-700">{t('packagesPreviewEyebrow')}</Eyebrow>
          <h2 id="packages-preview-heading" className="font-display text-3xl font-semibold tracking-tight text-ink-900 sm:text-4xl">{t('packagesPreviewTitle')}</h2>
        </div>
        <fieldset className="min-w-0">
          <legend className="sr-only">{t('packagesPreviewSelectPlan')}</legend>
          <div role="radiogroup" aria-label={t('packagesPreviewSelectPlan')} className="flex max-w-full flex-wrap gap-1 rounded-full border border-mist-100 bg-white p-1">
            {plans.map((plan) => <label key={plan.code} className="cursor-pointer">
              <input type="radio" name="preview-plan" value={plan.code} checked={selectedPlan.code === plan.code} onChange={() => onSelectPlan(plan)} className="peer sr-only" />
              <span className="block rounded-full px-4 py-2 text-xs font-semibold text-slate-500 transition-colors peer-checked:bg-ink-900 peer-checked:text-white peer-focus-visible:outline-none peer-focus-visible:ring-2 peer-focus-visible:ring-signal-500 motion-reduce:transition-none">{plan.name}</span>
            </label>)}
          </div>
        </fieldset>
      </Reveal>

      <div className="mt-8 grid gap-5 lg:grid-cols-[1.25fr_0.8fr]">
        <Card className="rounded-3xl border-teal-700/15 p-5 shadow-[0_18px_45px_rgba(10,60,56,0.07)] sm:p-8">
          <div className="mb-5 flex items-center justify-between gap-3">
            <h3 className="font-display text-xl font-semibold text-ink-900">{monthTitle}</h3>
            <p className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-widest text-slate-500"><span aria-hidden="true" className="h-2 w-2 rounded-full bg-signal-500" />{monthlyCount}</p>
          </div>
          <Presence identity={selectedPlan.code}><table aria-label={calendarLabel} className="w-full table-fixed border-separate border-spacing-1.5 text-center">
            <caption className="sr-only">{calendarLabel}</caption>
            <thead><tr>{dayInitials.map((initial, index) => {
              const weekday = weekOrder[index]!;
              return <th key={`${weekday}-${index}`} scope="col" className="pb-2 font-mono text-[10px] font-medium text-slate-500">
                <span aria-hidden="true">{initial}</span><span className="sr-only">{t(weekdayNameKeys[weekday]!)}</span>
              </th>;
            })}</tr></thead>
            <tbody>{calendar.map((week, weekIndex) => <tr key={weekIndex}>{week.map((day, dayIndex) => <td key={`${weekIndex}-${dayIndex}`} className="p-0">
              {day
              ? <div className={`relative mx-auto grid aspect-square min-h-9 place-items-center rounded-xl border text-sm ${day.pickup ? 'border-ink-900 bg-ink-900 font-semibold text-white' : 'border-mist-100 bg-white text-slate-500'}`}>
                  <span>{day.date}</span>
                  {day.pickup && <><span aria-hidden="true" className="absolute bottom-1.5 h-1.5 w-1.5 rounded-full bg-signal-500" /><span className="sr-only">{t('packagesScheduledPickup')}</span></>}
                </div>
                : <span aria-hidden="true" className="block aspect-square min-h-9" />}
            </td>)}</tr>)}</tbody>
          </table></Presence>
        </Card>

        <Card className="flex flex-col rounded-3xl border-teal-700/15 p-5 shadow-[0_18px_45px_rgba(10,60,56,0.07)] sm:p-8">
          <div className="flex items-start justify-between gap-4">
            <div><Eyebrow className="mb-1 text-teal-700">{t('packagesExpectedLabel')}</Eyebrow>
              <p className="font-display text-4xl font-semibold text-ink-900">{expectedKg}<span className="ml-1 text-base font-sans font-medium text-slate-500">{t('packagesKgUnit')}</span></p>
            </div>
            <div className="text-right"><Eyebrow className="mb-1 text-teal-700">{t('packagesIncludedLabel')}</Eyebrow>
              <p className="font-display text-2xl font-semibold text-ink-900">{includedKg} {t('packagesKgUnit')}</p>
            </div>
          </div>
          <svg viewBox="0 0 180 180" role="img" aria-label={t('packagesWasteContainerAlt')} className="mx-auto my-3 h-44 w-full max-w-56">
            <defs><clipPath id={`waste-container-interior-${clipId}`}><path d="M53 57h74l-8 89H61z" /></clipPath></defs>
            <path d="M47 48h86l-8 101a8 8 0 0 1-8 7H63a8 8 0 0 1-8-7z" fill="white" className={overCapacity ? 'stroke-status-missed' : 'stroke-ink-900'} strokeWidth="3" />
            <rect x="53" y={fillY} width="74" height={fillHeight} clipPath={`url(#waste-container-interior-${clipId})`} className={`${overCapacity ? 'fill-status-missed' : 'fill-teal-500'} transition-all duration-500 motion-reduce:transition-none`} />
            <path d="M45 46a4 4 0 0 1 4-4h82a4 4 0 0 1 4 4v4H45z" className="fill-ink-900" />
            <circle cx="90" cy="104" r="13" fill="none" className="stroke-mist-100" strokeWidth="2" />
          </svg>
          <label htmlFor="expected-kg" className="sr-only">{t('packagesSliderLabel')}</label>
          <input id="expected-kg" type="range" min={0} max={400} step={5} value={expectedKg} onChange={(event) => onExpectedKgChange(Number(event.currentTarget.value))} aria-label={t('packagesSliderLabel')} aria-valuetext={`${expectedKg} ${t('packagesKilograms')}`} className="mt-auto w-full cursor-pointer accent-ink-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink-900 focus-visible:ring-offset-2" />
          <div className="mt-2 flex justify-between font-mono text-[9px] text-slate-500"><span>0 {t('packagesKgUnit')}</span><span>400 {t('packagesKgUnit')}</span></div>
          <p role="status" className={`mt-4 flex items-start gap-2 text-sm font-medium ${overCapacity ? 'text-status-missed' : 'text-teal-700'}`}>
            <FontAwesomeIcon icon={overCapacity ? faTriangleExclamation : faCircleCheck} aria-hidden="true" className="mt-0.5 shrink-0" />
            <span>{status}</span>
          </p>
        </Card>
      </div>

      <div className="mt-5 flex items-center justify-between gap-3 rounded-full border border-mist-100 bg-white px-5 py-4 sm:px-8">
        <Eyebrow className="text-teal-700">{t('packagesEstimatedMonthlyCost')}</Eyebrow>
        <p aria-live="polite" className="font-display text-xl font-semibold text-ink-900 sm:text-3xl"><Presence identity={estimatedCost} inline className="inline-block"><span>{estimatedCost}</span></Presence><span className="ml-2 font-mono text-[10px] font-medium uppercase tracking-widest text-slate-500">{t('packagesCurrency')}</span></p>
      </div>
    </Container>
  </section>;
}

function PackagesLoading() {
  return <section aria-label={t('packagesLoadingLabel')} className="py-12 sm:py-16">
    <div role="status" aria-label={t('packagesLoadingLabel')} aria-busy="true">
      <Container>
        <div className="grid grid-cols-3 gap-2 sm:gap-5 lg:gap-6">{Array.from({ length: 3 }, (_, index) => <Card key={index} aria-hidden="true" className="grid min-h-44 content-start gap-2 p-2.5 sm:min-h-[528px] sm:gap-5 sm:p-7">
          <Skeleton shape="text" className="w-1/3" /><Skeleton shape="text" className="h-9 w-2/3" /><Skeleton shape="text" className="h-14 w-3/4" />
          <div className="flex justify-between">{Array.from({ length: 7 }, (_, day) => <Skeleton key={day} shape="circle" className="h-4 w-4" />)}</div>
          <Skeleton shape="rect" className="h-28" /><Skeleton shape="rect" className="mt-4 h-11 rounded-full" />
        </Card>)}</div>
        <div className="mt-10 grid min-h-[560px] gap-5 rounded-3xl bg-white-50 p-6 lg:grid-cols-2"><Skeleton className="h-full min-h-72" /><Skeleton className="h-full min-h-72" /></div>
      </Container>
    </div>
  </section>;
}

function PackagesError({ onRetry }: { onRetry: () => void }) {
  return <section aria-labelledby="packages-error-title" className="py-16">
    <Container className="grid justify-items-center gap-4 text-center">
      <h2 id="packages-error-title" className="sr-only">{t('packagesOptionsLabel')}</h2>
      <p role="alert" className="text-sm text-status-missed">{t('packagesError')}</p>
      <Button type="button" variant="outline" onClick={onRetry}>{t('homeRetry')}</Button>
    </Container>
  </section>;
}

function PackagesEmpty() {
  return <section aria-labelledby="packages-empty-title" className="py-16">
    <Container>
      <h2 id="packages-empty-title" className="sr-only">{t('packagesOptionsLabel')}</h2>
      <EmptyState title={t('packagesEmptyTitle')} description={t('packagesEmptyDescription')} action={<Button to="/contact" variant="secondary">{t('packagesContactUs')}</Button>} />
    </Container>
  </section>;
}

function StepsStrip() {
  return <section aria-labelledby="packages-steps-heading" className="bg-white py-12 sm:py-16">
    <Container>
      <h2 id="packages-steps-heading" className="sr-only">{t('packagesStepsHeading')}</h2>
      <ol className="grid gap-4 sm:grid-cols-3">
        {steps.map(({ key, icon }, index) => <li key={key} className="group flex min-h-28 items-center justify-center gap-4 rounded-2xl border border-teal-700/15 bg-white px-3 py-5 shadow-sm transition-[transform,box-shadow,border-color] duration-300 hover:-translate-y-1 hover:border-teal-700/35 hover:shadow-xl motion-reduce:transform-none motion-reduce:transition-none">
          <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-xl transition-transform duration-300 group-hover:scale-110 motion-reduce:transform-none ${index === 2 ? 'bg-signal-500 text-ink-900' : 'bg-emerald-50 text-teal-700'}`}><FontAwesomeIcon icon={icon} aria-hidden="true" /></span>
          <span className="font-display text-lg font-semibold text-ink-900">{t(key)}</span>
        </li>)}
      </ol>
    </Container>
  </section>;
}
