import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { faChevronLeft, faChevronRight } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { WEEK_START, countPickupsInWeek, type Pickup } from '@medwaste/shared';
import { buildPickupCalendarGrid } from '../../lib/customer/pickups';
import { formatCustomerDate } from '../../lib/customer/format';
import { t, type TranslationKey } from '../../lib/i18n';

const weekdayKeys: readonly TranslationKey[] = [
  'customerWeekdaySunday', 'customerWeekdayMonday', 'customerWeekdayTuesday', 'customerWeekdayWednesday',
  'customerWeekdayThursday', 'customerWeekdayFriday', 'customerWeekdaySaturday',
];
const weekdayLabels = Array.from({ length: 7 }, (_, offset) => t(weekdayKeys[(WEEK_START + offset) % 7]!));
const monthFormatter = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });

function startOfMonth(value: Date): Date {
  return new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), 1));
}

function shiftMonth(value: Date, amount: number): Date {
  return new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth() + amount, 1));
}

function monthKey(value: Date): string {
  return `${value.getUTCFullYear()}-${String(value.getUTCMonth()).padStart(2, '0')}`;
}

function dateFromOnly(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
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
  const currentMonth = startOfMonth(today);
  const finalMonth = shiftMonth(currentMonth, 2);
  const [month, setMonth] = useState(currentMonth);
  const [focusedDate, setFocusedDate] = useState(() => {
    if (value) return value;
    const candidate = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() + 1));
    const lastDate = new Date(Date.UTC(finalMonth.getUTCFullYear(), finalMonth.getUTCMonth() + 1, 0));
    while (candidate <= lastDate) {
      const date = candidate.toISOString().slice(0, 10);
      const weekday = candidate.getUTCDay();
      const underWeeklyLimit = !customerId || weeklyLimit === undefined || countPickupsInWeek(pickups, customerId, date) < weeklyLimit;
      if (pickupWeekdays.includes(weekday) && underWeeklyLimit) return date;
      candidate.setUTCDate(candidate.getUTCDate() + 1);
    }
    return new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() + 1)).toISOString().slice(0, 10);
  });
  const buttonRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const focusAfterRender = useRef(false);
  const tomorrow = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() + 1)).toISOString().slice(0, 10);
  const cells = buildPickupCalendarGrid(month);

  useEffect(() => {
    if (!focusAfterRender.current) return;
    focusAfterRender.current = false;
    buttonRefs.current[focusedDate]?.focus();
  }, [focusedDate, month]);

  const moveFocus = (date: string, delta: number) => {
    const target = dateFromOnly(date);
    target.setUTCDate(target.getUTCDate() + delta);
    let next = target.toISOString().slice(0, 10);
    const targetMonth = startOfMonth(target);
    if (targetMonth < currentMonth) {
      next = currentMonth.toISOString().slice(0, 10);
      setMonth(currentMonth);
    } else if (targetMonth > finalMonth) {
      next = new Date(Date.UTC(finalMonth.getUTCFullYear(), finalMonth.getUTCMonth() + 1, 0)).toISOString().slice(0, 10);
      setMonth(finalMonth);
    } else {
      setMonth(targetMonth);
    }
    focusAfterRender.current = true;
    setFocusedDate(next);
  };

  const handleDayKeyDown = (event: KeyboardEvent<HTMLButtonElement>, date: string) => {
    const moves: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
    if (moves[event.key] !== undefined) {
      event.preventDefault();
      moveFocus(date, moves[event.key]!);
      return;
    }
    if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      const target = dateFromOnly(date);
      const sinceStart = (target.getUTCDay() - WEEK_START + 7) % 7;
      moveFocus(date, event.key === 'Home' ? -sinceStart : 6 - sinceStart);
    }
  };

  const changeMonth = (amount: number) => {
    const next = shiftMonth(month, amount);
    if (next < currentMonth || next > finalMonth) return;
    setMonth(next);
    const nextFocus = next.toISOString().slice(0, 7) === focusedDate.slice(0, 7)
      ? focusedDate
      : new Date(Date.UTC(next.getUTCFullYear(), next.getUTCMonth(), 1)).toISOString().slice(0, 10);
    setFocusedDate(nextFocus);
  };

  return <section aria-labelledby="pickup-calendar-title" className="grid min-w-0 gap-4">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><p className="font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-slate-500">{t('pickupStepOne')}</p><h3 id="pickup-calendar-title" className="mt-1 font-display text-xl font-semibold text-ink-900">{monthFormatter.format(month)}</h3></div>
      <span className="rounded-full bg-mist-100 px-3 py-2 font-mono text-[10px] font-medium uppercase tracking-wider text-teal-700">{t('pickupPlanDays')}: {pickupWeekdays.map((day) => t(weekdayKeys[day]!)).join(` ${t('pickupAnd')} `)}</span>
    </div>
    <div role="grid" aria-label={t('pickupCalendarLabel')} aria-invalid={Boolean(error) || undefined} aria-describedby={error ? 'pickup-date-error' : undefined} className="grid min-w-0 gap-1">
      <div role="row" className="grid grid-cols-7 gap-1">
        {weekdayLabels.map((label) => <div key={label} role="columnheader" className="grid min-h-9 place-items-center px-0.5 text-center font-mono text-[9px] font-medium uppercase tracking-wide text-slate-500 sm:text-[10px]">{label}</div>)}
      </div>
      {cells.map((week, weekIndex) => <div key={`week-${weekIndex}`} role="row" className="grid grid-cols-7 gap-1">
        {week.map((cell, dayIndex) => {
          if (!cell) return <div key={`blank-${weekIndex}-${dayIndex}`} role="gridcell" aria-disabled="true" />;
          const hasPickup = pickups.some((pickup) => pickup.scheduledDate === cell.date && pickup.status !== 'cancelled');
          const beforeTomorrow = cell.date < tomorrow;
          const includedWeekday = pickupWeekdays.includes(cell.weekday);
          const weeklyLimitReached = Boolean(customerId && weeklyLimit !== undefined && countPickupsInWeek(pickups, customerId, cell.date) >= weeklyLimit);
          const available = !disabled && !beforeTomorrow && includedWeekday && !weeklyLimitReached;
          const unavailableReason = disabled ? t('pickupFormUnavailable') : beforeTomorrow ? t('pickupDateMustBeTomorrow') : !includedWeekday ? t('pickupDateNotOnPlan') : weeklyLimitReached ? t('pickupCalendarWeeklyLimitReached') : '';
          const accessibleName = [formatCustomerDate(cell.date), available ? t('pickupDateAvailable') : unavailableReason, hasPickup ? t('pickupExistingOnDate') : ''].filter(Boolean).join('. ');
          return <div key={cell.date} role="gridcell" aria-selected={value === cell.date || undefined}>
            <button
              ref={(node) => { buttonRefs.current[cell.date] = node; }}
              type="button"
              aria-label={accessibleName}
              aria-disabled={!available}
              aria-pressed={value === cell.date}
              title={hasPickup ? t('pickupExistingOnDate') : unavailableReason || undefined}
              tabIndex={focusedDate === cell.date ? 0 : -1}
              onClick={() => { if (available) { onChange(cell.date); setFocusedDate(cell.date); } }}
              onKeyDown={(event) => handleDayKeyDown(event, cell.date)}
              className={`relative grid min-h-11 w-full place-items-center rounded-xl border text-sm font-semibold tabular-nums transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500 ${value === cell.date ? 'border-teal-700 bg-teal-700 text-white' : available ? 'border-mist-100 bg-white text-ink-900 hover:border-teal-500' : 'border-transparent bg-mist-100/60 text-slate-500'} ${hasPickup ? 'pb-1' : ''}`}
            >
              {cell.day}{hasPickup && <><span aria-hidden="true" className={`absolute bottom-1 h-1 w-1 rounded-full ${value === cell.date ? 'bg-white' : 'bg-teal-700'}`} /><span className="sr-only">{t('pickupExistingOnDate')}</span></>}
            </button>
          </div>;
        })}
      </div>)}
    </div>
    <div className="flex justify-between gap-3">
      <button type="button" aria-label={t('pickupPreviousMonth')} onClick={() => changeMonth(-1)} disabled={monthKey(month) === monthKey(currentMonth)} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-mist-100 px-3 text-sm font-medium text-ink-900 disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500"><FontAwesomeIcon icon={faChevronLeft} aria-hidden="true" />{t('pickupPreviousMonth')}</button>
      <button type="button" aria-label={t('pickupNextMonth')} onClick={() => changeMonth(1)} disabled={monthKey(month) === monthKey(finalMonth)} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-mist-100 px-3 text-sm font-medium text-ink-900 disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500">{t('pickupNextMonth')}<FontAwesomeIcon icon={faChevronRight} aria-hidden="true" /></button>
    </div>
  </section>;
}
