import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { faChevronLeft, faChevronRight } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { WEEK_START } from '@medwaste/shared';
import { addCalendarDays, buildCalendarGrid, calendarDate } from '../../lib/calendar';
import { formatCustomerDate } from '../../lib/customer/format';
import { getActiveLocale } from '../../lib/i18n';

function formatMonth(value: Date): string {
  return new Intl.DateTimeFormat(getActiveLocale() === 'ar' ? 'ar-EG' : 'en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(value);
}

export interface MonthCalendarLabels {
  calendar: string;
  previousMonth: string;
  nextMonth: string;
  weekdays: readonly string[];
  available: string;
  marked: string;
}

function monthStart(value: Date): Date {
  return new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), 1));
}

function monthKey(value: Date): string {
  return `${value.getUTCFullYear()}-${String(value.getUTCMonth()).padStart(2, '0')}`;
}

function shiftMonth(value: Date, amount: number): Date {
  return new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth() + amount, 1));
}

function compareMonth(left: Date, right: Date): number {
  return monthKey(left).localeCompare(monthKey(right));
}

/** Reusable Saturday-first, keyboard-operable calendar for customer and admin pickup flows. */
export function MonthCalendar({
  month,
  selected,
  isSelectable,
  disabledReason,
  highlightedWeekdays,
  markedDates = [],
  onSelect,
  onMonthChange,
  labels,
  today,
  minMonth,
  maxMonth,
  initialFocusedDate,
  invalid = false,
  describedBy,
}: {
  month: Date;
  selected: string;
  isSelectable: (date: string) => boolean;
  disabledReason?: (date: string) => string;
  highlightedWeekdays: readonly number[];
  markedDates?: readonly string[];
  onSelect: (date: string) => void;
  onMonthChange?: (month: Date) => void;
  labels: MonthCalendarLabels;
  today?: string;
  minMonth?: Date;
  maxMonth?: Date;
  initialFocusedDate?: string;
  invalid?: boolean;
  describedBy?: string;
}) {
  const proposedInitialMonth = monthStart(initialFocusedDate ? calendarDate(initialFocusedDate) : month);
  const initialMonthIsInRange = (!minMonth || compareMonth(proposedInitialMonth, monthStart(minMonth)) >= 0)
    && (!maxMonth || compareMonth(proposedInitialMonth, monthStart(maxMonth)) <= 0);
  const [visibleMonth, setVisibleMonth] = useState(() => initialMonthIsInRange ? proposedInitialMonth : monthStart(month));
  const [focusedDate, setFocusedDate] = useState(initialFocusedDate ?? (selected || `${monthKey(monthStart(month))}-01`));
  const requestedMonthKey = monthKey(monthStart(month));
  const previousRequestedMonth = useRef(requestedMonthKey);
  const buttonRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const focusAfterRender = useRef(false);
  const cells = buildCalendarGrid(visibleMonth);

  useEffect(() => {
    if (previousRequestedMonth.current === requestedMonthKey) return;
    previousRequestedMonth.current = requestedMonthKey;
    const [year, monthNumber] = requestedMonthKey.split('-').map(Number);
    const nextMonth = new Date(Date.UTC(year!, monthNumber!, 1));
    setVisibleMonth(nextMonth);
    setFocusedDate((current) => current.slice(0, 7) === requestedMonthKey ? current : `${requestedMonthKey}-01`);
  }, [requestedMonthKey]);

  useEffect(() => {
    if (!focusAfterRender.current) return;
    focusAfterRender.current = false;
    buttonRefs.current[focusedDate]?.focus();
  }, [focusedDate, visibleMonth]);

  const navigateTo = (next: Date) => {
    const normalized = monthStart(next);
    if (minMonth && compareMonth(normalized, monthStart(minMonth)) < 0) return;
    if (maxMonth && compareMonth(normalized, monthStart(maxMonth)) > 0) return;
    setVisibleMonth(normalized);
    const focus = focusedDate.slice(0, 7) === monthKey(normalized)
      ? focusedDate
      : `${monthKey(normalized)}-01`;
    setFocusedDate(focus);
    onMonthChange?.(normalized);
  };

  const moveFocus = (date: string, amount: number) => {
    const target = calendarDate(addCalendarDays(date, amount));
    const targetMonth = monthStart(target);
    if (minMonth && compareMonth(targetMonth, monthStart(minMonth)) < 0) return;
    if (maxMonth && compareMonth(targetMonth, monthStart(maxMonth)) > 0) return;
    focusAfterRender.current = true;
    if (compareMonth(targetMonth, visibleMonth) !== 0) setVisibleMonth(targetMonth);
    setFocusedDate(target.toISOString().slice(0, 10));
  };

  const handleDayKeyDown = (event: KeyboardEvent<HTMLButtonElement>, date: string) => {
    const movements: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
    if (movements[event.key] !== undefined) {
      event.preventDefault();
      moveFocus(date, movements[event.key]!);
    } else if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      const day = calendarDate(date).getUTCDay();
      const sinceWeekStart = (day - WEEK_START + 7) % 7;
      moveFocus(date, event.key === 'Home' ? -sinceWeekStart : 6 - sinceWeekStart);
    }
  };

  return <div className="grid min-w-0 gap-3">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="font-display text-lg font-semibold text-ink-900" aria-live="polite">{formatMonth(visibleMonth)}</h3>
      <div className="flex gap-2">
        <button type="button" aria-label={labels.previousMonth} onClick={() => navigateTo(shiftMonth(visibleMonth, -1))} disabled={Boolean(minMonth && compareMonth(visibleMonth, monthStart(minMonth)) <= 0)} className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-mist-100 text-ink-900 hover:bg-white-50 disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500"><FontAwesomeIcon icon={faChevronLeft} aria-hidden="true" /></button>
        <button type="button" aria-label={labels.nextMonth} onClick={() => navigateTo(shiftMonth(visibleMonth, 1))} disabled={Boolean(maxMonth && compareMonth(visibleMonth, monthStart(maxMonth)) >= 0)} className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-mist-100 text-ink-900 hover:bg-white-50 disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500"><FontAwesomeIcon icon={faChevronRight} aria-hidden="true" /></button>
      </div>
    </div>
    <div role="grid" aria-label={labels.calendar} aria-invalid={invalid || undefined} aria-describedby={describedBy} className="grid min-w-0 gap-1">
      <div role="row" className="grid grid-cols-7 gap-1">
        {Array.from({ length: 7 }, (_, offset) => <div key={offset} role="columnheader" className="grid min-h-9 place-items-center px-0.5 text-center font-mono text-[9px] font-medium uppercase tracking-wide text-slate-500 sm:text-[10px]">{labels.weekdays[offset]}</div>)}
      </div>
      {cells.map((week, weekIndex) => <div key={`week-${weekIndex}`} role="row" className="grid grid-cols-7 gap-1">
        {week.map((cell, dayIndex) => {
          if (!cell) return <div key={`blank-${weekIndex}-${dayIndex}`} role="gridcell" aria-disabled="true" />;
          const selectable = isSelectable(cell.date);
          const marked = markedDates.includes(cell.date);
          const reason = selectable ? labels.available : disabledReason?.(cell.date) ?? '';
          const accessibleName = [formatCustomerDate(cell.date), selectable ? labels.available : reason, marked ? labels.marked : ''].filter(Boolean).join('. ');
          return <div key={cell.date} role="gridcell" aria-selected={selected === cell.date || undefined}>
            <button
              ref={(node) => { buttonRefs.current[cell.date] = node; }}
              type="button"
              aria-label={accessibleName}
              aria-disabled={!selectable}
              aria-current={cell.date === today ? 'date' : undefined}
              aria-pressed={selected === cell.date}
              title={marked ? labels.marked : reason || undefined}
              tabIndex={focusedDate === cell.date ? 0 : -1}
              onClick={() => { if (selectable) { onSelect(cell.date); setFocusedDate(cell.date); } }}
              onKeyDown={(event) => handleDayKeyDown(event, cell.date)}
              className={`relative grid min-h-11 w-full place-items-center rounded-xl border text-sm font-semibold tabular-nums transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500 ${selected === cell.date ? 'border-teal-700 bg-teal-700 text-white' : selectable ? 'border-mist-100 bg-white text-ink-900 hover:border-teal-500' : 'border-transparent bg-mist-100/60 text-slate-500'} ${highlightedWeekdays.includes(cell.weekday) && selected !== cell.date ? 'ring-1 ring-inset ring-teal-700/30' : ''} ${marked ? 'pb-1' : ''}`}
            >{cell.day}{marked && <><span aria-hidden="true" className={`absolute bottom-1 h-1 w-1 rounded-full ${selected === cell.date ? 'bg-white' : 'bg-teal-700'}`} /><span className="sr-only">{labels.marked}</span></>}</button>
          </div>;
        })}
      </div>)}
    </div>
  </div>;
}
