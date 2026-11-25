import { WEEK_START, countPickupsInWeek, type Pickup } from '@medwaste/shared';
import { MonthCalendar } from './MonthCalendar';
import { formatCustomerDate } from '../../lib/customer/format';
import { t, type TranslationKey } from '../../lib/i18n';

const weekdayKeys: readonly TranslationKey[] = [
  'customerWeekdaySunday', 'customerWeekdayMonday', 'customerWeekdayTuesday', 'customerWeekdayWednesday',
  'customerWeekdayThursday', 'customerWeekdayFriday', 'customerWeekdaySaturday',
];
const weekdayLabels = Array.from({ length: 7 }, (_, offset) => t(weekdayKeys[(WEEK_START + offset) % 7]!));

function monthStart(value: Date): Date {
  return new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), 1));
}

function addDays(value: string, amount: number): string {
  const date = new Date(`${value}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + amount);
  return date.toISOString().slice(0, 10);
}

function dateOnly(value: Date): string {
  return new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate())).toISOString().slice(0, 10);
}

export function PickupCalendar({ value, onChange, pickupWeekdays, pickups, customerId, weeklyLimit, today, disabled = false, error }: {
  value: string;
  onChange: (date: string) => void;
  pickupWeekdays: readonly number[];
  pickups: readonly Pickup[];
  customerId?: string;
  weeklyLimit?: number;
  today: Date;
  disabled?: boolean;
  error?: string;
}) {
  const todayDate = dateOnly(today);
  const firstSelectableDate = (() => {
    for (let offset = 1; offset <= 93; offset += 1) {
      const date = addDays(todayDate, offset);
      const weekday = new Date(`${date}T00:00:00.000Z`).getUTCDay();
      const underLimit = !customerId || weeklyLimit === undefined || countPickupsInWeek(pickups, customerId, date) < weeklyLimit;
      if (pickupWeekdays.includes(weekday) && underLimit) return date;
    }
    return addDays(todayDate, 1);
  })();
  const currentMonth = monthStart(today);
  const finalMonth = new Date(Date.UTC(currentMonth.getUTCFullYear(), currentMonth.getUTCMonth() + 2, 1));
  const calendarLabels = {
    calendar: t('pickupCalendarLabel'),
    previousMonth: t('pickupPreviousMonth'),
    nextMonth: t('pickupNextMonth'),
    weekdays: weekdayLabels,
    available: t('pickupDateAvailable'),
    marked: t('pickupExistingOnDate'),
  };

  return <section aria-label={t('pickupCalendarLabel')} className="grid min-w-0 gap-4">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><p className="font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-slate-500">{t('pickupStepOne')}</p></div>
      <span className="rounded-full bg-mist-100 px-3 py-2 font-mono text-[10px] font-medium uppercase tracking-wider text-teal-700">{t('pickupPlanDays')}: {pickupWeekdays.map((day) => t(weekdayKeys[day]!)).join(` ${t('pickupAnd')} `)}</span>
    </div>
    <MonthCalendar
      month={currentMonth}
      selected={value}
      isSelectable={(date) => {
        const weekday = new Date(`${date}T00:00:00.000Z`).getUTCDay();
        return !disabled && date > todayDate && pickupWeekdays.includes(weekday)
          && (!customerId || weeklyLimit === undefined || countPickupsInWeek(pickups, customerId, date) < weeklyLimit);
      }}
      disabledReason={(date) => disabled ? t('pickupFormUnavailable') : date <= todayDate ? t('pickupDateMustBeTomorrow') : !pickupWeekdays.includes(new Date(`${date}T00:00:00.000Z`).getUTCDay()) ? t('pickupDateNotOnPlan') : t('pickupCalendarWeeklyLimitReached')}
      highlightedWeekdays={pickupWeekdays}
      markedDates={pickups.filter(({ status }) => status !== 'cancelled').map(({ scheduledDate }) => scheduledDate)}
      onSelect={onChange}
      labels={calendarLabels}
      today={todayDate}
      minMonth={currentMonth}
      maxMonth={finalMonth}
      initialFocusedDate={value || firstSelectableDate}
      invalid={Boolean(error)}
      describedBy={error ? 'pickup-date-error' : undefined}
    />
    {error && <p id="pickup-date-error" className="text-sm text-status-missed">{error}</p>}
    {value && <p className="sr-only" aria-live="polite">{formatCustomerDate(value)}</p>}
  </section>;
}
