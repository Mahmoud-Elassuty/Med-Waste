import { WEEK_START, weekdayLabels, type PackageDTO } from '@medwaste/shared';
import type { TranslationKey } from '../../lib/i18n';
import { t } from '../../lib/i18n';
import { getPackagePickupWeekdays } from '../../lib/packagesCalendar';

const weekdayNameKeys: readonly TranslationKey[] = [
  'packagesWeekdaySunday', 'packagesWeekdayMonday', 'packagesWeekdayTuesday', 'packagesWeekdayWednesday',
  'packagesWeekdayThursday', 'packagesWeekdayFriday', 'packagesWeekdaySaturday',
];
const weekdays = Array.from({ length: 7 }, (_, offset) => (WEEK_START + offset) % 7);
const shortLabels = weekdayLabels();

/** Saturday-first package pickup schedule using the same calendar rules as Packages. */
export function PickupDayDots({ plan }: { plan: PackageDTO }) {
  const selected = getPackagePickupWeekdays(plan);
  const selectedNames = selected.map((weekday) => t(weekdayNameKeys[weekday]!));
  return <div role="group" aria-label={`${t('customerPickupDays')}: ${selectedNames.join(', ')}`} className="grid grid-cols-7 gap-1.5">
    {weekdays.map((weekday, index) => {
      const active = selected.includes(weekday);
      return <span key={weekday} className="grid min-w-0 justify-items-center gap-1" aria-hidden="true">
        <span className={`h-3 w-3 rounded-full border ${active ? 'border-teal-700 bg-teal-700 ring-2 ring-teal-700/15' : 'border-mist-100 bg-white'}`} />
        <span className={`font-mono text-[9px] uppercase ${active ? 'font-semibold text-teal-700' : 'text-slate-500'}`}>{shortLabels[index]}</span>
      </span>;
    })}
  </div>;
}
