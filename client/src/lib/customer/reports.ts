import { WASTE_TYPES, type Manifest, type Order, type PackageDTO, type Pickup, type Subscription, type WasteType } from '@medwaste/shared';
import { estimatedOverage, usageForPeriod } from './logic';

export function reportMonth(value: string): string { return value.slice(0, 7); }

function collectedDate(pickup: Pickup): string {
  return pickup.statusHistory.find(({ to }) => to === 'collected')?.timestamp ?? pickup.scheduledDate;
}

function activityDate(pickup: Pickup): string {
  return pickup.status === 'collected' || pickup.status === 'completed' ? collectedDate(pickup) : pickup.scheduledDate;
}

export function reportMonths(pickups: readonly Pickup[], manifests: readonly Manifest[], orders: readonly Order[], now = new Date()): string[] {
  const current = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const dates = [current, ...pickups.map(activityDate), ...manifests.map(({ createdAt }) => createdAt), ...orders.map(({ createdAt }) => createdAt)]
    .map(reportMonth).filter((value) => /^\d{4}-\d{2}$/.test(value) && value <= current);
  const earliest = dates.sort()[0] ?? current;
  const [year, month] = earliest.split('-').map(Number);
  const choices: string[] = [];
  const cursor = new Date(Date.UTC(year!, month! - 1, 1));
  while (cursor.toISOString().slice(0, 7) <= current) {
    choices.push(cursor.toISOString().slice(0, 7));
    cursor.setUTCMonth(cursor.getUTCMonth() + 1);
  }
  return choices.reverse();
}

export interface ReportPickup { pickup: Pickup; date: string; actualKg: number; manifest?: Manifest }
export interface WasteBreakdown { type: WasteType; kg: number; percent: number }

export function buildCustomerReport(month: string, pickups: readonly Pickup[], manifests: readonly Manifest[], orders: readonly Order[]) {
  const manifestByPickup = new Map(manifests.map((manifest) => [manifest.pickupId, manifest]));
  const monthPickups: ReportPickup[] = pickups
    .filter((pickup) => reportMonth(activityDate(pickup)) === month)
    .map((pickup) => ({
      pickup,
      date: activityDate(pickup),
      actualKg: pickup.status === 'collected' || pickup.status === 'completed'
        ? pickup.items.reduce((sum, item) => sum + (item.actualKg ?? 0), 0) : 0,
      manifest: manifestByPickup.get(pickup.id),
    }))
    .sort((left, right) => right.date.localeCompare(left.date) || right.pickup.number.localeCompare(left.pickup.number));
  const collected = monthPickups.filter(({ pickup }) => pickup.status === 'collected' || pickup.status === 'completed');
  const totalKg = collected.reduce((sum, row) => sum + row.actualKg, 0);
  const waste = WASTE_TYPES.map((type): WasteBreakdown => {
    const kg = collected.reduce((sum, { pickup }) => sum + pickup.items
      .filter((item) => item.wasteType === type)
      .reduce((weight, item) => weight + (item.actualKg ?? 0), 0), 0);
    return { type, kg, percent: totalKg > 0 ? kg / totalKg * 100 : 0 };
  });
  const issuedManifests = manifests.filter(({ createdAt }) => reportMonth(createdAt) === month);
  const shopOrders = orders.filter(({ createdAt, status }) => reportMonth(createdAt) === month && status !== 'cancelled');
  return {
    pickups: monthPickups,
    collectedCount: collected.length,
    totalKg,
    issuedCount: issuedManifests.length,
    ordersValuePiasters: shopOrders.reduce((sum, order) => sum + order.totalPiasters, 0),
    waste,
    hasActivity: monthPickups.length > 0 || issuedManifests.length > 0 || shopOrders.length > 0,
  };
}

export function reportSubscriptionUsage(pickups: readonly Pickup[], subscription: Subscription | null | undefined, plan: PackageDTO | undefined) {
  const usedKg = subscription?.status === 'active' ? usageForPeriod(pickups, subscription) : 0;
  return { usedKg, overage: plan && subscription?.status === 'active' ? estimatedOverage(usedKg, plan) : 0 };
}
