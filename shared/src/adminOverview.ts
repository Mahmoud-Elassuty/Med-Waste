import { LOW_STOCK_THRESHOLD, RENEWAL_WINDOW_DAYS, WEEK_START } from './constants/index.js';
import { isLowStock, isOutOfStock } from './shop.js';
import type { AdminOverview, Customer, Inquiry, Manifest, Order, Package, Pickup, Product, Subscription, SubscriptionEvent } from './schemas/domain.js';

export interface AdminOverviewSettings {
  lowStockThreshold: number;
  renewalWindowDays: number;
}

export const DEFAULT_ADMIN_OVERVIEW_SETTINGS: Readonly<AdminOverviewSettings> = {
  lowStockThreshold: LOW_STOCK_THRESHOLD,
  renewalWindowDays: RENEWAL_WINDOW_DAYS,
};

export interface AdminOverviewData {
  customers: readonly Customer[];
  subscriptions: readonly Subscription[];
  packages: readonly Package[];
  pickups: readonly Pickup[];
  products: readonly Product[];
  orders: readonly Order[];
  inquiries: readonly Inquiry[];
  subscriptionEvents: readonly SubscriptionEvent[];
  manifests: readonly Manifest[];
}

const cairoDateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit',
});
const shortDateFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'UTC', day: 'numeric', month: 'short',
});

/** Returns a YYYY-MM-DD Cairo calendar day without relying on the host machine timezone. */
export function todayInCairo(now = new Date()): string {
  const parts = Object.fromEntries(cairoDateFormatter.formatToParts(now).map(({ type, value }) => [type, value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

function dateValue(date: string): Date {
  return new Date(`${date}T00:00:00.000Z`);
}

function addDays(date: string, count: number): string {
  const value = dateValue(date);
  value.setUTCDate(value.getUTCDate() + count);
  return value.toISOString().slice(0, 10);
}

function withinInclusive(date: string, start: string, end: string): boolean {
  return date >= start && date <= end;
}

type ActivityRow = AdminOverview['recentActivity'][number];

/**
 * Builds the complete admin overview projection. Requested pickups, pending plans,
 * new inquiries, and placed orders are separate queues; customer-originated history
 * stays out of recent activity because it is already represented in those queues.
 */
export function buildAdminOverview(
  data: AdminOverviewData,
  now = new Date(),
  settings: AdminOverviewSettings = DEFAULT_ADMIN_OVERVIEW_SETTINGS,
): AdminOverview {
  const today = todayInCairo(now);
  const weekday = dateValue(today).getUTCDay();
  const weekStart = addDays(today, -((weekday - WEEK_START + 7) % 7));
  const weekDates = Array.from({ length: 7 }, (_, offset) => addDays(weekStart, offset));
  const customerById = new Map(data.customers.map((customer) => [customer.id, customer]));
  const packageById = new Map(data.packages.map((pkg) => [pkg.id, pkg]));
  const packageName = (id: string) => packageById.get(id)?.name ?? id;
  const customerForInquiry = (inquiry: Inquiry) => data.customers.find((customer) => customer.email.toLowerCase() === inquiry.email.toLowerCase());
  const queue = <T,>(rows: T[], total = rows.length) => ({ total, rows: rows.slice(0, 5) });

  // Requested/cancelled/missed pickups do not count as scheduled work for today.
  const todayPickups = data.pickups.filter((pickup) => pickup.scheduledDate === today && ['scheduled', 'collected', 'completed'].includes(pickup.status));
  const requested = data.pickups.filter(({ status }) => status === 'requested')
    .sort((left, right) => left.createdAt.localeCompare(right.createdAt) || left.number.localeCompare(right.number));
  const pending = data.subscriptions.filter(({ status }) => status === 'pending')
    .sort((left, right) => (left.requestedAt ?? left.createdAt).localeCompare(right.requestedAt ?? right.createdAt) || left.id.localeCompare(right.id));
  const newInquiries = data.inquiries.filter(({ status }) => status === 'new')
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt) || right.id.localeCompare(left.id));
  const placedOrders = data.orders.filter(({ status }) => status === 'placed')
    .sort((left, right) => left.createdAt.localeCompare(right.createdAt) || left.number.localeCompare(right.number));
  const requestedRows = requested.map((pickup) => ({
    pickupId: pickup.id, number: pickup.number, customerId: pickup.customerId,
    facilityName: customerById.get(pickup.customerId)?.facilityName ?? 'Unknown facility',
    date: pickup.scheduledDate, estimatedKg: pickup.items.reduce((sum, item) => sum + item.estimatedKg, 0), packageId: pickup.packageId, pickup,
  }));
  const pendingRows = pending.map((subscription) => ({
    subscriptionId: subscription.id, customerId: subscription.customerId,
    facilityName: customerById.get(subscription.customerId)?.facilityName ?? 'Unknown facility',
    packageId: subscription.packageId, packageName: packageName(subscription.packageId),
    requestedAt: subscription.requestedAt ?? subscription.createdAt,
    subscription, customer: customerById.get(subscription.customerId)!,
  }));
  const inquiryRows = newInquiries.map((inquiry) => {
    const customer = customerForInquiry(inquiry);
    return {
      inquiryId: inquiry.id, ...(inquiry.type ? { type: inquiry.type } : {}), senderName: inquiry.name,
      facilityName: inquiry.facility ?? customer?.facilityName ?? null, customerId: customer?.id ?? null,
      message: inquiry.message.slice(0, 140), createdAt: inquiry.createdAt,
    };
  });
  const orderRows = placedOrders.map((order) => ({
    orderId: order.id, number: order.number, customerId: order.customerId,
    facilityName: (order.customerId ? customerById.get(order.customerId)?.facilityName : null) ?? order.guestContact?.facility ?? 'Unknown facility',
    totalPiasters: order.totalPiasters, createdAt: order.createdAt,
  }));
  const queues = {
    requestedPickups: queue(requestedRows), pendingSubscriptions: queue(pendingRows),
    newInquiries: queue(inquiryRows), openOrders: queue(orderRows),
  };

  const activity: ActivityRow[] = [];
  for (const pickup of data.pickups) {
    const customer = customerById.get(pickup.customerId);
    for (const entry of pickup.statusHistory) {
      if (entry.actorRole !== 'admin') continue;
      const common = { customerId: pickup.customerId, facilityName: customer?.facilityName ?? null, actorName: entry.actorName, createdAt: entry.timestamp, pickupId: pickup.id, pickupNumber: pickup.number };
      if (entry.to === 'scheduled' && entry.from === 'requested') activity.push({ id: entry.id, type: 'pickup_confirmed', ...common, date: pickup.scheduledDate });
      if (entry.to === 'collected') {
        const manifest = data.manifests.find(({ pickupId }) => pickupId === pickup.id);
        const actualKg = pickup.items.reduce((sum, item) => sum + (item.actualKg ?? 0), 0);
        activity.push({ id: entry.id, type: 'pickup_collected', ...common, actualKg, ...(manifest ? { manifestNumber: manifest.manifestNumber } : {}) });
      }
      if (entry.to === 'missed') activity.push({ id: entry.id, type: 'pickup_missed', ...common });
      if (entry.to === 'cancelled') activity.push({ id: entry.id, type: 'pickup_cancelled', ...common });
      if (entry.to === 'rescheduled') activity.push({ id: entry.id, type: 'pickup_rescheduled', ...common, date: pickup.scheduledDate });
    }
  }
  for (const order of data.orders) {
    const customer = order.customerId ? customerById.get(order.customerId) : undefined;
    for (const entry of order.statusHistory) {
      if (entry.actor.role !== 'admin' || !['confirmed', 'delivered', 'cancelled'].includes(entry.to)) continue;
      activity.push({
        id: entry.id,
        type: entry.to === 'confirmed' ? 'order_confirmed' : entry.to === 'delivered' ? 'order_delivered' : 'order_cancelled',
        customerId: order.customerId, facilityName: customer?.facilityName ?? order.guestContact?.facility ?? null, actorName: entry.actorName,
        createdAt: entry.timestamp, orderId: order.id, orderNumber: order.number,
      });
    }
  }
  for (const event of data.subscriptionEvents) {
    const customer = customerById.get(event.customerId);
    activity.push({
      id: event.id, type: `subscription_${event.type}` as ActivityRow['type'], customerId: event.customerId,
      facilityName: customer?.facilityName ?? null, actorName: event.actorName, createdAt: event.createdAt,
      subscriptionId: event.subscriptionId, packageName: packageName(event.packageId),
    });
  }
  for (const inquiry of data.inquiries) {
    if (inquiry.status !== 'handled' || !inquiry.handledAt || !inquiry.handledByName) continue;
    const customer = customerForInquiry(inquiry);
    activity.push({
      id: `inquiry-handled:${inquiry.id}`, type: 'inquiry_handled', customerId: customer?.id ?? null,
      facilityName: inquiry.facility ?? customer?.facilityName ?? null, actorName: inquiry.handledByName,
      createdAt: inquiry.handledAt, ...(inquiry.type ? { inquiryType: inquiry.type } : {}),
    });
  }
  activity.sort((left, right) => right.createdAt.localeCompare(left.createdAt) || right.id.localeCompare(left.id));

  const activeSubscriptions = data.subscriptions.filter(({ status }) => status === 'active');
  const renewalEnd = addDays(today, settings.renewalWindowDays);
  const renewalsDue = activeSubscriptions.filter((subscription) => {
    if (!subscription.currentPeriodEnd) return false;
    const endDate = todayInCairo(new Date(subscription.currentPeriodEnd));
    return withinInclusive(endDate, today, renewalEnd);
  }).length;
  const outOfStock = data.products.filter((product) => isOutOfStock(product, settings.lowStockThreshold)).length;
  const lowStock = data.products.filter((product) => isLowStock(product, settings.lowStockThreshold)).length;
  const counts = {
    pickupsToday: todayPickups.length,
    collectedToday: todayPickups.filter(({ status }) => status === 'collected' || status === 'completed').length,
    leftToday: todayPickups.filter(({ status }) => status === 'scheduled').length,
    awaitingConfirmation: queues.requestedPickups.total,
    activeSubscriptions: activeSubscriptions.length,
    pendingActivation: queues.pendingSubscriptions.total,
    lowStock, outOfStock, renewalsDue,
  };

  return {
    date: today,
    updatedAt: now.toISOString(),
    settings: { ...settings },
    counts,
    weekDays: weekDates.map((date) => ({
      date, isToday: date === today,
      count: data.pickups.filter((pickup) => pickup.scheduledDate === date && ['scheduled', 'collected', 'completed'].includes(pickup.status)).length,
    })),
    queues,
    quietDay: Object.values(queues).every(({ total }) => total === 0),
    recentActivity: activity.slice(0, 8),
  };
}

/** Relative time is injected with `now` so tests never depend on the wall clock. */
export function formatRelative(value: string | Date, now = new Date()): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.valueOf())) return '';
  const elapsed = Math.max(0, now.getTime() - date.getTime());
  const seconds = Math.floor(elapsed / 1000);
  if (seconds < 60) return 'just now';
  const dateKey = todayInCairo(date);
  const today = todayInCairo(now);
  if (dateKey === addDays(today, -1)) return 'Yesterday';
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  return shortDateFormatter.format(date);
}

export function pickupCountLabel(count: number): string {
  return `${count} ${count === 1 ? 'pickup' : 'pickups'}`;
}

/** Quiet review data is always derived from busy seed data; resetMockDb restores busy data. */
export function deriveQuietAdminOverviewData(data: AdminOverviewData, now = new Date()): AdminOverviewData {
  const timestamp = now.toISOString();
  const admin = { id: 'user-admin-demo', role: 'admin' as const };
  const pickups = data.pickups.map((pickup) => pickup.status !== 'requested' ? pickup : {
    ...pickup, status: 'scheduled' as const, updatedAt: timestamp,
    statusHistory: [...pickup.statusHistory, {
      id: `quiet-scheduled:${pickup.id}`, pickupId: pickup.id, from: 'requested' as const, to: 'scheduled' as const,
      actor: admin, actorName: 'MedWaste Admin', actorRole: 'admin' as const, reason: null, note: null, timestamp,
    }],
  });
  const subscriptions = data.subscriptions.map((subscription) => subscription.status !== 'pending' ? subscription : {
    ...subscription, status: 'active' as const,
    currentPeriodStart: `${todayInCairo(now)}T00:00:00.000Z`,
    currentPeriodEnd: `${addDays(todayInCairo(now), 30)}T00:00:00.000Z`, updatedAt: timestamp,
  });
  const inquiries = data.inquiries.map((inquiry) => inquiry.status !== 'new' ? inquiry : {
    ...inquiry, status: 'handled' as const, handledBy: 'user-admin-demo', handledAt: timestamp,
    handledByName: 'MedWaste Admin', updatedAt: timestamp,
  });
  const orders = data.orders.map((order) => order.status !== 'placed' ? order : {
    ...order, status: 'delivered' as const, updatedAt: timestamp,
    statusHistory: [...order.statusHistory, {
      id: `quiet-delivered:${order.id}`, orderId: order.id, from: 'placed' as const, to: 'delivered' as const,
      actor: admin, actorName: 'MedWaste Admin', note: null, timestamp,
    }],
  });
  const subscriptionEvents = subscriptions.flatMap((subscription) => data.subscriptions.find(({ id }) => id === subscription.id)?.status === 'pending'
    ? [{ id: `quiet-activated:${subscription.id}`, subscriptionId: subscription.id, customerId: subscription.customerId, type: 'activated' as const, packageId: subscription.packageId, actorId: 'user-admin-demo', actorName: 'MedWaste Admin', createdAt: timestamp }]
    : []);
  return { ...data, pickups, subscriptions, inquiries, orders, subscriptionEvents };
}
