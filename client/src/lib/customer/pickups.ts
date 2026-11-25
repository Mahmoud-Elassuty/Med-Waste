import { WEEK_START, isAllowedPickupDate, countPickupsInWeek, type PackageDTO, type Pickup, type PickupStatus, type WasteType } from '@medwaste/shared';
import type { TimelineItem, TimelineState } from '../../components/dashboard/Timeline';
import { formatCustomerDate, formatCustomerTimestamp } from './format';
import { t, type TranslationKey } from '../i18n';
import { getPackagePickupWeekdays } from '../packagesCalendar';

export const PICKUP_FILTERS = ['all', 'active', 'completed', 'closed'] as const;
export type PickupFilter = (typeof PICKUP_FILTERS)[number];
export interface PickupListState { tab: PickupFilter; query: string; page: number; }

export function parsePickupListState(search: string): PickupListState {
  const params = new URLSearchParams(search);
  const tabValue = params.get('tab');
  const tab = PICKUP_FILTERS.includes(tabValue as PickupFilter) ? tabValue as PickupFilter : 'all';
  const pageValue = Number(params.get('page'));
  return {
    tab,
    query: params.get('q')?.trim() ?? '',
    page: Number.isSafeInteger(pageValue) && pageValue > 0 ? pageValue : 1,
  };
}

export function normalizedPickupListSearch(search: string): string {
  const params = new URLSearchParams(search);
  const parsed = parsePickupListState(search);
  if (parsed.tab === 'all') params.delete('tab'); else params.set('tab', parsed.tab);
  if (parsed.query) params.set('q', parsed.query); else params.delete('q');
  if (parsed.page > 1) params.set('page', String(parsed.page)); else params.delete('page');
  return params.toString();
}

const streamLabels: Record<WasteType, TranslationKey> = {
  infectious: 'wasteInfectious', sharps: 'wasteSharps', pathological: 'wastePathological',
  pharmaceutical: 'wastePharmaceutical', chemical: 'wasteChemical', general: 'wasteGeneral',
};

function belongsToFilter(pickup: Pickup, filter: PickupFilter): boolean {
  if (filter === 'all') return true;
  if (filter === 'active') return ['requested', 'scheduled', 'rescheduled', 'collected'].includes(pickup.status);
  if (filter === 'completed') return pickup.status === 'completed';
  return pickup.status === 'cancelled' || pickup.status === 'missed';
}

export function countPickupsByFilter(pickups: readonly Pickup[], filter: PickupFilter): number {
  return pickups.filter((pickup) => belongsToFilter(pickup, filter)).length;
}

export function filterAndSortPickups(pickups: readonly Pickup[], filter: PickupFilter, query: string): Pickup[] {
  const normalizedQuery = query.trim().toLocaleLowerCase('en');
  return pickups.filter((pickup) => {
    if (!belongsToFilter(pickup, filter)) return false;
    if (!normalizedQuery) return true;
    const haystack = [
      pickup.number,
      pickup.scheduledDate,
      formatCustomerDate(pickup.scheduledDate),
      ...pickup.items.map(({ wasteType }) => t(streamLabels[wasteType])),
    ].join(' ').toLocaleLowerCase('en');
    return haystack.includes(normalizedQuery);
  }).slice().sort((left, right) => right.createdAt.localeCompare(left.createdAt) || right.number.localeCompare(left.number));
}

export function paginatePickups(pickups: readonly Pickup[], page: number, pageSize = 8) {
  const safePageSize = Math.max(1, Math.floor(pageSize));
  const pageCount = Math.max(1, Math.ceil(pickups.length / safePageSize));
  const currentPage = Math.min(Math.max(1, Math.floor(page)), pageCount);
  const startIndex = (currentPage - 1) * safePageSize;
  return {
    rows: pickups.slice(startIndex, startIndex + safePageSize),
    page: currentPage,
    pageCount,
    total: pickups.length,
    start: pickups.length ? startIndex + 1 : 0,
    end: Math.min(startIndex + safePageSize, pickups.length),
  };
}

export interface PickupCalendarDay { date: string; day: number; weekday: number; }
export type PickupCalendarCell = PickupCalendarDay | null;

export function buildPickupCalendarGrid(month: Date): PickupCalendarCell[][] {
  const year = month.getUTCFullYear();
  const monthIndex = month.getUTCMonth();
  const firstDay = new Date(Date.UTC(year, monthIndex, 1));
  const leadingEmptyDays = (firstDay.getUTCDay() - WEEK_START + 7) % 7;
  const daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  const cells: PickupCalendarCell[] = [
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

function addUtcDays(dateOnly: string, days: number): string {
  const date = new Date(`${dateOnly}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** Compute future dates using the same plan-weekday and Saturday-start quota rules as the API. */
export function nextAvailablePickupDates(plan: PackageDTO, pickups: readonly Pickup[], customerId: string, afterDate: string, limit = 3): string[] {
  const schedule = { pickupWeekdays: getPackagePickupWeekdays(plan) };
  const dates: string[] = [];
  for (let offset = 1; offset <= 180 && dates.length < limit; offset += 1) {
    const candidate = addUtcDays(afterDate, offset);
    if (isAllowedPickupDate(schedule, candidate) && countPickupsInWeek(pickups, customerId, candidate) < plan.pickupsPerWeek) dates.push(candidate);
  }
  return dates;
}

const mainStages: Array<{ status: Extract<PickupStatus, 'requested' | 'scheduled' | 'collected' | 'completed'>; label: TranslationKey; note: TranslationKey }> = [
  { status: 'requested', label: 'statusRequested', note: 'pickupTimelineRequestedNote' },
  { status: 'scheduled', label: 'statusScheduled', note: 'pickupTimelineScheduledNote' },
  { status: 'collected', label: 'statusCollected', note: 'pickupTimelineCollectedNote' },
  { status: 'completed', label: 'statusCompleted', note: 'pickupTimelineCompletedNote' },
];

function eventDescription(pickup: Pickup, status: PickupStatus, fallback: TranslationKey): string | undefined {
  const event = pickup.statusHistory.filter(({ to }) => to === status).at(-1);
  if (!event) return undefined;
  const timestamp = formatCustomerTimestamp(event.timestamp);
  const note = event.note?.trim() || t(fallback);
  const actor = t('pickupByActor').replace('{name}', event.actorName);
  const description = status === 'scheduled' && event.actorRole === 'admin'
    ? t('pickupTimelineScheduledBy').replace('{name}', event.actorName)
    : actor;
  return `${timestamp} · ${description}${event.note?.trim() ? ` · ${event.note.trim()}` : status === 'scheduled' ? '' : ` · ${note}`}`;
}

export interface PickupTimeline { items: TimelineItem[]; progress: number | null; totalSteps: 4; }

export function buildPickupTimeline(pickup: Pickup): PickupTimeline {
  const events = pickup.statusHistory;
  const mainStagesSeen = mainStages.filter(({ status }) => events.some(({ to }) => to === status));
  const latestMainIndex = Math.max(0, ...mainStagesSeen.map(({ status }) => mainStages.findIndex((stage) => stage.status === status)));
  const finalMainIndex = mainStages.findIndex(({ status }) => status === pickup.status);
  const sideEvents = events.filter(({ to }) => to === 'cancelled' || to === 'missed' || to === 'rescheduled');
  const happyPath = finalMainIndex >= 0 && sideEvents.length === 0;
  const reachedIndex = finalMainIndex >= 0 ? finalMainIndex : latestMainIndex;
  const rescheduledIsCurrent = (pickup.status === 'scheduled' || pickup.status === 'rescheduled') && sideEvents.at(-1)?.to === 'rescheduled';

  const items: TimelineItem[] = [];
  mainStages.forEach(({ status, label, note }, index) => {
    const hasEvent = events.some(({ to }) => to === status);
    const isCurrent = happyPath && index === finalMainIndex;
    const state: TimelineState = isCurrent ? 'next' : index <= reachedIndex && hasEvent ? 'done' : 'upcoming';
    items.push({
      id: `stage-${status}`,
      label: t(label),
      description: eventDescription(pickup, status, note),
      state,
    });

    if (status === 'scheduled') {
      sideEvents.filter(({ to }) => to === 'rescheduled').forEach((event, sideIndex, reschedules) => {
        const isCurrentReschedule = rescheduledIsCurrent && sideIndex === reschedules.length - 1;
        const timestamp = formatCustomerTimestamp(event.timestamp);
        const noteText = event.note?.trim() || t('pickupTimelineRescheduledNote');
        const newDate = `${t('pickupNewDate')}: ${formatCustomerDate(pickup.scheduledDate)}`;
        const actor = t('pickupByActor').replace('{name}', event.actorName);
        items.push({
          id: `side-rescheduled-${event.id}`,
          label: t('statusRescheduled'),
          description: `${timestamp} · ${newDate} · ${actor}${event.note ? ` · ${noteText}` : ''}`,
          state: 'rescheduled',
          current: isCurrentReschedule,
        });
      });
    }
  });

  sideEvents.filter(({ to }) => to === 'cancelled' || to === 'missed').forEach((event) => {
    const cancelled = event.to === 'cancelled';
    const timestamp = formatCustomerTimestamp(event.timestamp);
    const actor = t('pickupByActor').replace('{name}', event.actorName);
    items.push({
      id: `side-${event.to}-${event.id}`,
      label: t(cancelled ? 'statusCancelled' : 'statusMissed'),
      description: `${timestamp} · ${actor}${event.note?.trim() ? ` · ${event.note.trim()}` : ` · ${t(cancelled ? 'pickupTimelineCancelledNote' : 'pickupTimelineMissedNote')}`}`,
      state: cancelled ? 'cancelled' : 'missed',
      current: pickup.status === event.to,
    });
  });

  return { items, progress: happyPath ? finalMainIndex + 1 : null, totalSteps: 4 };
}
