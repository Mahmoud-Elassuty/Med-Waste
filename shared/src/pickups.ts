import { WEEK_START, type PickupAction, type PickupStatus, type Role, type WasteType } from './constants/index.js';
import { apiErrorSchema, dateOnlySchema, type Pickup, type PickupActor, type PickupItem, type PickupStatusHistory, type Subscription } from './schemas/index.js';

export interface PickupTransitionPayload {
  scheduledDate?: string;
  items?: Array<{ wasteType: WasteType; actualKg: number }>;
  reason?: string;
  note?: string;
}

export type PickupTransitionResult =
  | { ok: true; pickup: Pickup; historyEntries: PickupStatusHistory[] }
  | { ok: false; error: ReturnType<typeof apiErrorSchema.parse> };

function invalid(message: string, details?: Record<string, unknown>): PickupTransitionResult {
  return { ok: false, error: apiErrorSchema.parse({ code: 'INVALID_TRANSITION', message, ...(details ? { details } : {}) }) };
}

function appendHistory(pickup: Pickup, from: PickupStatus | null, to: PickupStatus, actor: PickupActor, actorName: string, reason: string | undefined, note: string | undefined, timestamp: string): PickupStatusHistory {
  return { id: `history-${crypto.randomUUID()}`, pickupId: pickup.id, from, to, actor, actorName, actorRole: actor.role, reason: reason ?? null, note: note ?? null, timestamp };
}

function dateIsValid(date: string | undefined): date is string {
  return typeof date === 'string' && dateOnlySchema.safeParse(date).success;
}

/** Pure lifecycle transition. Invalid state/role combinations return INVALID_TRANSITION. */
export function transitionPickup(pickup: Pickup, action: PickupAction, actor: PickupActor, payload: PickupTransitionPayload = {}, now = new Date(), actorName = actor.role === 'admin' ? 'Admin' : 'Customer'): PickupTransitionResult {
  const adminAction = actor.role === 'admin';
  const timestamp = now.toISOString();
  let nextStatus: PickupStatus;
  let scheduledDate = pickup.scheduledDate;
  let items: PickupItem[] = pickup.items;
  let historyEntries: PickupStatusHistory[];

  switch (action) {
    case 'schedule':
      if (!adminAction || pickup.status !== 'requested') return invalid('Only an admin can schedule a requested pickup.');
      if (payload.scheduledDate && !dateIsValid(payload.scheduledDate)) return invalid('The scheduled date is invalid.');
      nextStatus = 'scheduled';
      scheduledDate = payload.scheduledDate ?? scheduledDate;
      break;
    case 'collect': {
      if (!adminAction || pickup.status !== 'scheduled') return invalid('Only an admin can collect a scheduled pickup.');
      if (!payload.items?.length || new Set(payload.items.map(({ wasteType }) => wasteType)).size !== payload.items.length) return invalid('Actual kilograms must be recorded once for each selected waste type.');
      const actualByStream = new Map(payload.items.map(({ wasteType, actualKg }) => [wasteType, actualKg]));
      if (payload.items.some(({ actualKg }) => !Number.isFinite(actualKg) || actualKg <= 0 || actualKg > 5000)) return invalid('Actual kilograms must be greater than zero and no more than 5,000.');
      if (actualByStream.size === 0) return invalid('At least one waste stream must have recorded weight.');
      items = payload.items.map(({ wasteType, actualKg }) => {
        const requestedItem = pickup.items.find((item) => item.wasteType === wasteType);
        return {
          id: requestedItem?.id ?? `${pickup.id}-collected-${wasteType}`,
          wasteType,
          estimatedKg: requestedItem?.estimatedKg ?? 0,
          actualKg,
        };
      });
      nextStatus = 'collected';
      break;
    }
    case 'complete':
      if (!adminAction || pickup.status !== 'collected') return invalid('Only an admin can complete a collected pickup.');
      nextStatus = 'completed';
      break;
    case 'cancel':
      if (!(pickup.status === 'requested' || pickup.status === 'scheduled')) return invalid('Only requested or scheduled pickups can be cancelled.');
      if (!adminAction && actor.role !== 'customer') return invalid('This role cannot cancel pickups.');
      nextStatus = 'cancelled';
      break;
    case 'miss':
      if (!adminAction || pickup.status !== 'scheduled') return invalid('Only an admin can mark a scheduled pickup missed.');
      nextStatus = 'missed';
      break;
    case 'reschedule':
      if (!adminAction || (pickup.status !== 'scheduled' && pickup.status !== 'missed')) return invalid('Only an admin can reschedule a scheduled or missed pickup.');
      if (!dateIsValid(payload.scheduledDate) || payload.scheduledDate === pickup.scheduledDate) return invalid('A new valid scheduled date is required.');
      nextStatus = 'scheduled';
      scheduledDate = payload.scheduledDate;
      break;
    default:
      return invalid('Unsupported pickup action.');
  }

  if (action === 'reschedule') {
    historyEntries = [
      appendHistory(pickup, pickup.status, 'rescheduled', actor, actorName, payload.reason, payload.note, timestamp),
      appendHistory(pickup, 'rescheduled', 'scheduled', actor, actorName, payload.reason, payload.note, timestamp),
    ];
  } else {
    historyEntries = [appendHistory(pickup, pickup.status, nextStatus, actor, actorName, payload.reason, payload.note, timestamp)];
  }

  const nextPickup: Pickup = {
    ...pickup,
    status: nextStatus,
    scheduledDate,
    items,
    updatedAt: timestamp,
    statusHistory: [...pickup.statusHistory, ...historyEntries],
  };
  return { ok: true, pickup: nextPickup, historyEntries };
}

/** The subscription status is authoritative; there is no automatic expiry job in v1.2. */
export function canRequestPickup(subscription: Subscription | null | undefined): boolean {
  return subscription?.status === 'active';
}

/** `YYYY-MM-DD` values are interpreted as UTC calendar dates; Date inputs use their UTC date. */
function asUtcDate(value: Date | string): Date | null {
  if (value instanceof Date) return Number.isNaN(value.valueOf()) ? null : new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate()));
  if (!dateIsValid(value)) return null;
  return new Date(`${value}T00:00:00.000Z`);
}

export function isAllowedPickupDate(pkg: { pickupWeekdays?: readonly number[] }, date: Date | string): boolean {
  const parsed = asUtcDate(date);
  return parsed !== null && Boolean(pkg.pickupWeekdays?.includes(parsed.getUTCDay()));
}

function startOfPickupWeek(date: Date): Date {
  const start = new Date(date);
  const daysSinceStart = (start.getUTCDay() - WEEK_START + 7) % 7;
  start.setUTCDate(start.getUTCDate() - daysSinceStart);
  return start;
}

/** Counts all non-cancelled pickups in the Saturday-start week containing `date`. */
export function countPickupsInWeek(pickups: readonly Pickup[], customerId: string, date: Date | string): number {
  const parsed = asUtcDate(date);
  if (!parsed) return 0;
  const start = startOfPickupWeek(parsed).toISOString().slice(0, 10);
  const endDate = new Date(`${start}T00:00:00.000Z`);
  endDate.setUTCDate(endDate.getUTCDate() + 7);
  const end = endDate.toISOString().slice(0, 10);
  return pickups.filter((pickup) => pickup.customerId === customerId && pickup.status !== 'cancelled' && pickup.scheduledDate >= start && pickup.scheduledDate < end).length;
}

/** `counter` is the last number already used; passing zero returns the first number. */
export function nextManifestNumber(counter: number, year: number): string {
  if (!Number.isSafeInteger(counter) || counter < 0) throw new RangeError('Manifest counter must be a non-negative safe integer.');
  if (!Number.isInteger(year) || year < 1000 || year > 9999) throw new RangeError('Manifest year must be a four-digit year.');
  const next = counter + 1;
  if (next > 999999) throw new RangeError('Manifest counter exceeds six digits.');
  return `MW-${year}-${String(next).padStart(6, '0')}`;
}

export function actorFor(userId: string, role: Role): PickupActor {
  return { id: userId, role };
}
