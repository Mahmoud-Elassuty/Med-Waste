import { PACKAGE_CODES, RENEWAL_WINDOW_DAYS, type Customer, type PackageDTO, type Pickup, type Subscription } from '@medwaste/shared';
import { estimatedOverage, renewalDaysRemaining, usageForPeriod } from '../customer/logic';
import { formatCustomerDate, formatKg } from '../customer/format';
import { t, type TranslationKey } from '../i18n';
import { todayInCairo } from '../date';
import { addCalendarMonths } from '../calendar';

export function addCustomerPeriodMonths(date: string, months: number): string {
  return addCalendarMonths(date, months);
}

export const CUSTOMER_STATUSES = ['active', 'pending', 'expired', 'cancelled', 'none'] as const;
export type CustomerListStatus = typeof CUSTOMER_STATUSES[number] | '';
export type CustomerQuickView = 'pending' | 'renewing' | '';

export interface CustomerListState {
  query: string;
  status: CustomerListStatus;
  packageId: string;
  pill: CustomerQuickView;
  page: number;
}

export interface AdminCustomerRow {
  customer: Customer;
  subscription: Subscription | null;
  plan: PackageDTO | null;
  status: typeof CUSTOMER_STATUSES[number];
  usageKg: number | null;
  renewalDays: number | null;
  nextPickup: Pickup | null;
  lastPickup: Pickup | null;
}

export const DEFAULT_CUSTOMER_LIST_STATE: CustomerListState = { query: '', status: '', packageId: '', pill: '', page: 1 };
const statusSet = new Set<string>(CUSTOMER_STATUSES);

function pickupCollectionTime(pickup: Pickup): string | null {
  const event = pickup.statusHistory.filter(({ to }) => to === 'collected' || to === 'completed').at(-1);
  return event?.timestamp ?? (pickup.status === 'collected' || pickup.status === 'completed' ? pickup.scheduledDate : null);
}

/** Pure admin customer row projection shared by list and detail summaries. */
export function buildCustomerRows(
  customers: readonly Customer[],
  subscriptions: readonly Subscription[],
  plans: readonly PackageDTO[],
  pickups: readonly Pickup[],
  now = new Date(),
  renewalWindowDays = RENEWAL_WINDOW_DAYS,
): AdminCustomerRow[] {
  const subscriptionByCustomer = new Map(subscriptions.map((subscription) => [subscription.customerId, subscription]));
  const pickupsByCustomer = new Map<string, Pickup[]>();
  const today = todayInCairo(now);
  for (const pickup of pickups) {
    const list = pickupsByCustomer.get(pickup.customerId) ?? [];
    list.push(pickup);
    pickupsByCustomer.set(pickup.customerId, list);
  }
  return customers.map((customer) => {
    const subscription = subscriptionByCustomer.get(customer.id) ?? null;
    const customerPickups = pickupsByCustomer.get(customer.id) ?? [];
    const nextPickup = customerPickups
      .filter((pickup) => (pickup.status === 'requested' || pickup.status === 'scheduled') && pickup.scheduledDate >= today)
      .slice().sort((left, right) => left.scheduledDate.localeCompare(right.scheduledDate) || left.createdAt.localeCompare(right.createdAt))[0] ?? null;
    const lastPickup = customerPickups
      .filter((pickup) => pickup.status === 'collected' || pickup.status === 'completed')
      .slice().sort((left, right) => (pickupCollectionTime(right) ?? '').localeCompare(pickupCollectionTime(left) ?? ''))[0] ?? null;
    const plan = subscription ? plans.find(({ code }) => code === subscription.packageId) ?? null : null;
    const status: CustomerListStatus = subscription?.status ?? 'none';
    return {
      customer,
      subscription,
      plan,
      status,
      usageKg: !subscription || subscription.status === 'pending' ? null : usageForPeriod(customerPickups, subscription),
      renewalDays: renewalDaysRemaining(subscription, now, renewalWindowDays),
      nextPickup,
      lastPickup,
    };
  }).sort((left, right) => left.customer.facilityName.localeCompare(right.customer.facilityName, 'en') || left.customer.id.localeCompare(right.customer.id));
}

export function overageForRow(row: AdminCustomerRow): number | null {
  return row.usageKg !== null && row.plan ? estimatedOverage(row.usageKg, row.plan) : null;
}

export function parseCustomerListState(search: string, validPackageIds?: readonly string[]): CustomerListState {
  const params = new URLSearchParams(search);
  const query = params.get('q')?.trim() ?? '';
  const status = params.get('status') ?? '';
  const packageId = params.get('package') ?? '';
  const pill = params.get('pill') ?? '';
  const page = Number(params.get('page'));
  return {
    query,
    status: statusSet.has(status) ? status as CustomerListStatus : '',
    packageId: packageId && PACKAGE_CODES.includes(packageId as typeof PACKAGE_CODES[number]) && (!validPackageIds || validPackageIds.includes(packageId)) ? packageId : '',
    pill: pill === 'pending' || pill === 'renewing' ? pill : '',
    page: Number.isSafeInteger(page) && page > 0 ? page : 1,
  };
}

export function normalizeCustomerSearch(search: string, validPackageIds?: readonly string[]): string {
  const source = new URLSearchParams(search);
  const state = parseCustomerListState(search, validPackageIds);
  const params = new URLSearchParams();
  if (state.query) params.set('q', state.query);
  if (state.status) params.set('status', state.status);
  if (state.packageId) params.set('package', state.packageId);
  if (state.pill) params.set('pill', state.pill);
  if (state.page > 1) params.set('page', String(state.page));
  const forced = source.get('state');
  if (import.meta.env.VITE_USE_MOCK === 'true' && ['loading', 'empty', 'error'].includes(forced ?? '')) params.set('state', forced!);
  return params.toString();
}

export function filterCustomerRows(rows: readonly AdminCustomerRow[], state: CustomerListState): AdminCustomerRow[] {
  const query = state.query.toLocaleLowerCase('en');
  return rows.filter((row) => {
    if (state.status && row.status !== state.status) return false;
    if (state.packageId && row.subscription?.packageId !== state.packageId) return false;
    if (state.pill === 'pending' && row.status !== 'pending') return false;
    if (state.pill === 'renewing' && row.renewalDays === null) return false;
    if (!query) return true;
    return `${row.customer.facilityName} ${row.customer.contactName} ${row.customer.email} ${row.customer.city ?? ''}`.toLocaleLowerCase('en').includes(query);
  });
}

export function sortCustomerRows(rows: readonly AdminCustomerRow[], pill: CustomerQuickView): AdminCustomerRow[] {
  return rows.slice().sort((left, right) => {
    if (pill === 'pending') {
      const leftAt = left.subscription?.requestedAt ?? left.subscription?.createdAt ?? '';
      const rightAt = right.subscription?.requestedAt ?? right.subscription?.createdAt ?? '';
      return leftAt.localeCompare(rightAt) || left.customer.facilityName.localeCompare(right.customer.facilityName, 'en');
    }
    if (pill === 'renewing') {
      const leftEnd = left.subscription?.currentPeriodEnd ?? '';
      const rightEnd = right.subscription?.currentPeriodEnd ?? '';
      return leftEnd.localeCompare(rightEnd) || left.customer.facilityName.localeCompare(right.customer.facilityName, 'en');
    }
    return left.customer.facilityName.localeCompare(right.customer.facilityName, 'en') || left.customer.id.localeCompare(right.customer.id);
  });
}

export function paginateCustomerRows<T>(rows: readonly T[], page: number, pageSize = 10) {
  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize));
  const currentPage = Math.min(Math.max(1, Math.floor(page)), pageCount);
  const startIndex = (currentPage - 1) * pageSize;
  return {
    rows: rows.slice(startIndex, startIndex + pageSize), page: currentPage, pageCount,
    total: rows.length, start: rows.length ? startIndex + 1 : 0, end: Math.min(startIndex + pageSize, rows.length),
  };
}

function rowStatusLabel(status: CustomerListStatus): string {
  const key: Record<Exclude<CustomerListStatus, ''>, TranslationKey> = {
    active: 'customerStatusActive', pending: 'customerStatusPending', expired: 'customerStatusExpired',
    cancelled: 'customerStatusCancelled', none: 'adminCustomerStatusNone',
  };
  return status ? t(key[status]) : '';
}

function safeCsvCell(value: string | number): string {
  let text = String(value);
  if (/^\s*[=+\-@]/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}

function formatCairoDate(value: Date | string): string {
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.valueOf()) ? '' : formatCustomerDate(`${todayInCairo(date)}T00:00:00.000Z`);
}

/** CSV for the current filtered rows, encoded with a UTF-8 BOM for spreadsheet compatibility. */
export function customerRowsToCsv(rows: readonly AdminCustomerRow[]): string {
  const headers = [
    'adminCustomerCsvFacility', 'adminCustomerCsvCity', 'adminCustomerCsvContact', 'adminCustomerCsvEmail',
    'adminCustomerCsvPhone', 'adminCustomerCsvPackage', 'adminCustomerCsvStatus', 'adminCustomerCsvPeriodEnd',
    'adminCustomerCsvUsage', 'adminCustomerCsvIncluded', 'adminCustomerCsvNextPickup', 'adminCustomerCsvLastPickup',
  ].map((key) => t(key as TranslationKey));
  const body = rows.map(({ customer, plan, status, subscription, usageKg, nextPickup, lastPickup }) => [
    customer.facilityName,
    customer.city ?? '',
    customer.contactName,
    customer.email,
    customer.phone,
    plan?.name ?? '',
    rowStatusLabel(status),
    subscription?.currentPeriodEnd ? formatCairoDate(subscription.currentPeriodEnd) : '',
    usageKg === null ? '' : formatKg(usageKg).replace(/\s*kg$/, ''),
    plan ? formatKg(plan.includedKgPerMonth).replace(/\s*kg$/, '') : '',
    nextPickup ? formatCustomerDate(`${nextPickup.scheduledDate}T00:00:00.000Z`) : '',
    lastPickup ? formatCairoDate(pickupCollectionTime(lastPickup) ?? lastPickup.scheduledDate) : '',
  ].map(safeCsvCell).join(','));
  return `\uFEFF${[headers.map(safeCsvCell).join(','), ...body].join('\r\n')}`;
}

export function customerStatusText(status: CustomerListStatus): string {
  return rowStatusLabel(status);
}

export { RENEWAL_WINDOW_DAYS };
