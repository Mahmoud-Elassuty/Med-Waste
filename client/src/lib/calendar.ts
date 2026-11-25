import { WEEK_START } from '@medwaste/shared';

export interface CalendarDay { date: string; day: number; weekday: number; }
export type CalendarCell = CalendarDay | null;

/** Build a Saturday-first grid for the UTC representation of date-only calendar dates. */
export function buildCalendarGrid(month: Date): CalendarCell[][] {
  const year = month.getUTCFullYear();
  const monthIndex = month.getUTCMonth();
  const firstDay = new Date(Date.UTC(year, monthIndex, 1));
  const leadingEmptyDays = (firstDay.getUTCDay() - WEEK_START + 7) % 7;
  const daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  const cells: CalendarCell[] = [
    ...Array.from({ length: leadingEmptyDays }, () => null),
    ...Array.from({ length: daysInMonth }, (_, index) => {
      const day = index + 1;
      const date = new Date(Date.UTC(year, monthIndex, day)).toISOString().slice(0, 10);
      return { date, day, weekday: new Date(`${date}T00:00:00.000Z`).getUTCDay() };
    }),
  ];
  while (cells.length % 7 !== 0) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, index) => cells.slice(index * 7, index * 7 + 7));
}

export function calendarDate(date: string): Date {
  return new Date(`${date}T00:00:00.000Z`);
}

export function addCalendarDays(date: string, days: number): string {
  const value = calendarDate(date);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

/** Add whole calendar months to a date-only value, clamping to the target month's final day. */
export function addCalendarMonths(date: string, months: number): string {
  const [rawYear, rawMonth, rawDay] = date.split('-').map(Number);
  const year = rawYear ?? 1970;
  const month = rawMonth ?? 1;
  const day = rawDay ?? 1;
  const firstTargetDay = new Date(Date.UTC(year, month - 1 + months, 1));
  const lastTargetDay = new Date(Date.UTC(firstTargetDay.getUTCFullYear(), firstTargetDay.getUTCMonth() + 1, 0)).getUTCDate();
  firstTargetDay.setUTCDate(Math.min(day, lastTargetDay));
  return firstTargetDay.toISOString().slice(0, 10);
}
