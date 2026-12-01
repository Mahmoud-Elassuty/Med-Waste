import { Link } from 'react-router-dom';
import type { PackageDTO } from '@medwaste/shared';
import { t } from '../../lib/i18n';

/** Small-screen overview: all three plans remain visible without shrinking full detail cards. */
export function CompactPlanCard({ plan, subscribe = false }: { plan: PackageDTO; subscribe?: boolean }) {
  return <Link
    to={subscribe ? `/register?plan=${encodeURIComponent(plan.code)}` : `/packages?plan=${encodeURIComponent(plan.code)}#packages-preview-heading`}
    aria-label={`${plan.name}: ${plan.pickupsPerWeek} ${t('homePackagesWeek')}, ${plan.priceMonthly} ${t('packagesCurrency')}`}
    className={`flex h-full min-w-0 flex-col rounded-2xl border p-2.5 text-start shadow-sm transition-[transform,box-shadow] hover:-translate-y-1 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 motion-reduce:transform-none ${plan.isPopular ? 'border-ink-900 bg-ink-900 text-white' : 'border-mist-100 bg-white text-ink-900'}`}
  >
    <span className={`min-h-8 break-words font-display text-[13px] font-semibold leading-tight ${plan.isPopular ? 'text-white' : 'text-ink-900'}`}>{plan.name}</span>
    <span className={`mt-2 text-[10px] leading-4 ${plan.isPopular ? 'text-white/75' : 'text-slate-500'}`}>{plan.pickupsPerWeek} {t('homePackagesWeek')}</span>
    <strong className="mt-2 text-[17px] leading-tight tabular-nums">{new Intl.NumberFormat('en-US').format(plan.priceMonthly)}</strong>
    <span className={`text-[9px] ${plan.isPopular ? 'text-white/70' : 'text-slate-500'}`}>{t('packagesCurrency')} / {t('homePackagesPerMonth')}</span>
    <span className={`mt-3 border-t pt-2 text-[9px] ${plan.isPopular ? 'border-white/20 text-white/75' : 'border-mist-100 text-slate-500'}`}>{plan.includedKgPerMonth} {t('packagesKgUnit')}</span>
    <span className={`mt-auto pt-2 text-[10px] font-bold ${plan.isPopular ? 'text-signal-500' : 'text-teal-700'}`}>{subscribe ? t('packagesSubscribe') : t('homePackagesChoosePlan')} →</span>
  </Link>;
}
