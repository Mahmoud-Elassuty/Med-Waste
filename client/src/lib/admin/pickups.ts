import { WEEK_START, type Pickup } from '@medwaste/shared';

export const ADMIN_PICKUP_TABS = ['requested', 'scheduled', 'completed', 'cancelled-missed', 'all'] as const;
export type AdminPickupTab = typeof ADMIN_PICKUP_TABS[number];
export const ADMIN_PICKUP_DATE_FILTERS = ['today', 'week', 'month'] as const;
export type AdminPickupDateFilter = typeof ADMIN_PICKUP_DATE_FILTERS[number];
export const ADMIN_PICKUP_PACKAGES = ['basic', 'standard', 'premium', 'custom'] as const;
export type AdminPickupPackageFilter = typeof ADMIN_PICKUP_PACKAGES[number];

export interface AdminPickupListState {
  tab: AdminPickupTab;
  query: string;
  date: AdminPickupDateFilter | '';
  packageCode: AdminPickupPackageFilter | '';
  overdue: boolean;
  page: number;
}

export interface AdminPickupStats {
  requested: number;
  scheduledThisWeek: number;
  overdue: number;
  completedThisMonth: number;
  completedKgThisMonth: number;
}

export interface AdminPickupRowData {
  pickup: Pickup;
  facilityName: string;
  city: string;
}

const cairoDateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit',
});
const cairoDateTimeFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
});

function cairoDateTimeParts(value: Date): Record<string, number> {
  return Object.fromEntries(cairoDateTimeFormatter.formatToParts(value).map(({ type, value: part }) => [type, Number(part)]));
}

/** A `datetime-local` value representing `now` in Cairo, independent of the browser timezone. */
export function cairoDateTimeInputValue(now = new Date()): string {
  const parts = cairoDateTimeParts(now);
  return `${parts.year}-${String(parts.month).padStart(2, '0')}-${String(parts.day).padStart(2, '0')}T${String(parts.hour).padStart(2, '0')}:${String(parts.minute).padStart(2, '0')}`;
}

/** Convert a Cairo-local `datetime-local` value into an ISO timestamp and reject invalid DST gaps. */
export function cairoDateTimeToIso(value: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!match) return null;
  const [, year, month, day, hour, minute] = match;
  const localAsUtc = Date.UTC(Number(year), Number(month) - 1, Number(day), Number(hour), Number(minute));
  const check = new Date(localAsUtc);
  if (!Number.isFinite(localAsUtc) || check.getUTCFullYear() !== Number(year) || check.getUTCMonth() + 1 !== Number(month) || check.getUTCDate() !== Number(day) || Number(hour) > 23 || Number(minute) > 59) return null;
  let instant = localAsUtc;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const parts = cairoDateTimeParts(new Date(instant));
    const representedAsUtc = Date.UTC(parts.year!, parts.month! - 1, parts.day!, parts.hour!, parts.minute!, parts.second!);
    const offset = representedAsUtc - Math.floor(instant / 1000) * 1000;
    instant = localAsUtc - offset;
  }
  const result = new Date(instant);
  return cairoDateTimeInputValue(result) === value ? result.toISOString() : null;
}

/** Returns today's Cairo calendar date as YYYY-MM-DD. The Date can be injected for deterministic tests. */
export function todayInCairo(now = new Date()): string {
  const parts = cairoDateFormatter.formatToParts(now);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function dateOnly(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

function addDays(value: string, days: number): string {
  const date = dateOnly(value);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function cairoWeekRange(now = new Date()): { start: string; endExclusive: string } {
  const today = todayInCairo(now);
  const weekday = dateOnly(today).getUTCDay();
  const daysSinceStart = (weekday - WEEK_START + 7) % 7;
  const start = addDays(today, -daysSinceStart);
  return { start, endExclusive: addDays(start, 7) };
}

export function cairoMonthRange(now = new Date()): { start: string; endExclusive: string } {
  const today = todayInCairo(now);
  const [year, month] = today.split('-');
  const start = `${year}-${month}-01`;
  const end = new Date(Date.UTC(Number(year), Number(month), 1)).toISOString().slice(0, 10);
  return { start, endExclusive: end };
}

export function isOverdue(pickup: Pick<Pickup, 'status' | 'scheduledDate'>, now = new Date()): boolean {
  return pickup.status === 'scheduled' && pickup.scheduledDate < todayInCairo(now);
}

function isWithinRange(date: string, range: { start: string; endExclusive: string }): boolean {
  return date >= range.start && date < range.endExclusive;
}

export function parseAdminPickupListState(search: string): AdminPickupListState {
  const params = new URLSearchParams(search);
  const tabValue = params.get('tab');
  const dateValue = params.get('date');
  const packageValue = params.get('package');
  const pageValue = Number(params.get('page'));
  return {
    tab: ADMIN_PICKUP_TABS.includes(tabValue as AdminPickupTab) ? tabValue as AdminPickupTab : 'requested',
    query: params.get('q')?.trim() ?? '',
    date: ADMIN_PICKUP_DATE_FILTERS.includes(dateValue as AdminPickupDateFilter) ? dateValue as AdminPickupDateFilter : '',
    packageCode: ADMIN_PICKUP_PACKAGES.includes(packageValue as AdminPickupPackageFilter) ? packageValue as AdminPickupPackageFilter : '',
    overdue: params.get('overdue') === 'true',
    page: Number.isSafeInteger(pageValue) && pageValue > 0 ? pageValue : 1,
  };
}

export function normalizeAdminPickupSearch(search: string): string {
  const source = new URLSearchParams(search);
  const state = parseAdminPickupListState(search);
  const params = new URLSearchParams();
  if (state.tab !== 'requested') params.set('tab', state.tab);
  if (state.query) params.set('q', state.query);
  if (state.date) params.set('date', state.date);
  if (state.packageCode) params.set('package', state.packageCode);
  if (state.overdue) params.set('overdue', 'true');
  if (state.page > 1) params.set('page', String(state.page));
  const forcedState = source.get('state');
  if (import.meta.env.DEV && (forcedState === 'loading' || forcedState === 'empty' || forcedState === 'error')) params.set('state', forcedState);
  return params.toString();
}

export function filterAdminPickups(
  rows: readonly AdminPickupRowData[],
  state: Pick<AdminPickupListState, 'tab' | 'query' | 'date' | 'packageCode' | 'overdue'>,
  now = new Date(),
): AdminPickupRowData[] {
  const query = state.query.trim().toLocaleLowerCase('en');
  const week = state.date === 'week' ? cairoWeekRange(now) : null;
  const month = state.date === 'month' ? cairoMonthRange(now) : null;
  const today = todayInCairo(now);
  return rows.filter(({ pickup, facilityName, city }) => {
    if (state.tab === 'requested' && pickup.status !== 'requested') return false;
    if (state.tab === 'scheduled' && pickup.status !== 'scheduled') return false;
    if (state.tab === 'completed' && pickup.status !== 'completed') return false;
    if (state.tab === 'cancelled-missed' && pickup.status !== 'cancelled' && pickup.status !== 'missed') return false;
    if (state.overdue && !isOverdue(pickup, now)) return false;
    if (state.date === 'today' && pickup.scheduledDate !== today) return false;
    if (week && !isWithinRange(pickup.scheduledDate, week)) return false;
    if (month && !isWithinRange(pickup.scheduledDate, month)) return false;
    if (state.packageCode && pickup.packageId !== state.packageCode) return false;
    if (!query) return true;
    return `${pickup.number} ${facilityName} ${city}`.toLocaleLowerCase('en').includes(query);
  });
}

function compareRequested(left: AdminPickupRowData, right: AdminPickupRowData): number {
  return left.pickup.createdAt.localeCompare(right.pickup.createdAt) || left.pickup.number.localeCompare(right.pickup.number);
}

function compareScheduled(left: AdminPickupRowData, right: AdminPickupRowData): number {
  return left.pickup.scheduledDate.localeCompare(right.pickup.scheduledDate) || left.pickup.number.localeCompare(right.pickup.number);
}

function compareNewest(left: AdminPickupRowData, right: AdminPickupRowData): number {
  return right.pickup.createdAt.localeCompare(left.pickup.createdAt) || right.pickup.number.localeCompare(left.pickup.number);
}

export function sortAdminPickups(rows: readonly AdminPickupRowData[], tab: AdminPickupTab): AdminPickupRowData[] {
  const compare = tab === 'requested' ? compareRequested : tab === 'scheduled' ? compareScheduled : compareNewest;
  return rows.slice().sort(compare);
}

function completionDate(pickup: Pickup): string | undefined {
  const completed = pickup.statusHistory.filter(({ to }) => to === 'completed').at(-1);
  return completed ? todayInCairo(new Date(completed.timestamp)) : undefined;
}

export function adminPickupStats(pickups: readonly Pickup[], now = new Date()): AdminPickupStats {
  const week = cairoWeekRange(now);
  const month = cairoMonthRange(now);
  const completedThisMonth = pickups.filter((pickup) => pickup.status === 'completed' && completionDate(pickup) && isWithinRange(completionDate(pickup)!, month));
  return {
    requested: pickups.filter(({ status }) => status === 'requested').length,
    scheduledThisWeek: pickups.filter(({ status, scheduledDate }) => status === 'scheduled' && isWithinRange(scheduledDate, week)).length,
    overdue: pickups.filter((pickup) => isOverdue(pickup, now)).length,
    completedThisMonth: completedThisMonth.length,
    completedKgThisMonth: completedThisMonth.reduce((sum, pickup) => sum + pickup.items.reduce((weight, item) => weight + (item.actualKg ?? 0), 0), 0),
  };
}

export function paginateAdminPickups<T>(rows: readonly T[], page: number, pageSize = 12) {
  const safePage = Math.max(1, Math.floor(page));
  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  const currentPage = Math.min(safePage, totalPages);
  const startIndex = (currentPage - 1) * pageSize;
  return {
    rows: rows.slice(startIndex, startIndex + pageSize),
    page: currentPage,
    pageCount: totalPages,
    total: rows.length,
    start: rows.length ? startIndex + 1 : 0,
    end: Math.min(startIndex + pageSize, rows.length),
  };
}

export function weekdayIndex(date: string): number {
  return dateOnly(date).getUTCDay();
}

export function isOnOrAfterCairoToday(date: string, now = new Date()): boolean {
  return date >= todayInCairo(now);
}
