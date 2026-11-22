import { WEEK_START, type PackageDTO } from '@medwaste/shared';

const weekdayOrder = Array.from({ length: 7 }, (_, offset) => (WEEK_START + offset) % 7);

/** Uses the configured schedule, or a balanced Saturday-first illustration for API data without one. */
export function getPackagePickupWeekdays(plan: PackageDTO): number[] {
  const configuredWeekdays = plan.pickupWeekdays;
  if (configuredWeekdays) return weekdayOrder.filter((day) => configuredWeekdays.includes(day));

  const count = Math.min(weekdayOrder.length, Math.max(0, plan.pickupsPerWeek));
  if (count === 0) return [];
  const selectedIndexes = new Set(Array.from({ length: count }, (_, index) => Math.floor(index * weekdayOrder.length / count)));
  return weekdayOrder.filter((_, index) => selectedIndexes.has(index));
}

export interface CalendarDay {
  date: number;
  weekday: number;
  pickup: boolean;
}

export type CalendarCell = CalendarDay | null;

/** Creates a Saturday-first calendar grid for the month containing `now`. */
export function buildMonthGrid(now: Date, pickupWeekdays: readonly number[]): CalendarCell[][] {
  const year = now.getFullYear();
  const month = now.getMonth();
  const firstWeekday = new Date(year, month, 1).getDay();
  const leadingEmptyDays = (firstWeekday - WEEK_START + 7) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: CalendarCell[] = [
    ...Array.from({ length: leadingEmptyDays }, () => null),
    ...Array.from({ length: daysInMonth }, (_, index) => {
      const date = index + 1;
      const weekday = new Date(year, month, date).getDay();
      return { date, weekday, pickup: pickupWeekdays.includes(weekday) };
    }),
  ];
  while (cells.length % 7 !== 0) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, index) => cells.slice(index * 7, index * 7 + 7));
}

export function countMonthlyPickups(now: Date, pickupWeekdays: readonly number[]): number {
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  let count = 0;
  for (let date = 1; date <= daysInMonth; date += 1) {
    if (pickupWeekdays.includes(new Date(now.getFullYear(), now.getMonth(), date).getDay())) count += 1;
  }
  return count;
}

export function formatMonthTitle(now: Date, locale = 'en-US'): string {
  return new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(now);
}
