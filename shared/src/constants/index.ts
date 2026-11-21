export const ROLES = ['customer', 'driver', 'admin'] as const;
export type Role = (typeof ROLES)[number];

export const PICKUP_STATUSES = [
  'Scheduled', 'Assigned', 'Accepted', 'OnTheWay', 'Arrived', 'Collected',
  'Delivered', 'Completed', 'Cancelled', 'Missed', 'Rescheduled',
] as const;
export type PickupStatus = (typeof PICKUP_STATUSES)[number];

export const PICKUP_TYPES = ['scheduled', 'extra'] as const;
export type PickupType = (typeof PICKUP_TYPES)[number];
export const SLOTS = ['morning', 'evening'] as const;
export type Slot = (typeof SLOTS)[number];

export const SUBSCRIPTION_STATUSES = ['pending_payment', 'active', 'past_due', 'suspended', 'cancelled'] as const;
export type SubscriptionStatus = (typeof SUBSCRIPTION_STATUSES)[number];
export const ORDER_STATUSES = ['pending_payment', 'paid', 'preparing', 'out_for_delivery', 'delivered', 'cancelled'] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];
export const PAYMENT_KINDS = ['subscription', 'invoice', 'extra_pickup', 'order'] as const;
export type PaymentKind = (typeof PAYMENT_KINDS)[number];
export const PAYMENT_STATUSES = ['pending', 'paid', 'failed', 'refunded'] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];
export const WASTE_TYPES = ['infectious', 'sharps', 'pathological', 'pharmaceutical', 'chemical', 'general'] as const;
export type WasteType = (typeof WASTE_TYPES)[number];
/** JavaScript weekday index for Saturday. */
export const WEEK_START = 6;
const WEEKDAY_LABELS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'] as const;
export function weekdayLabels(): string[] {
  return Array.from({ length: 7 }, (_, offset) => WEEKDAY_LABELS[(WEEK_START + offset) % 7]!);
}
export const RISK_LEVELS = ['high', 'medium', 'low'] as const;
export type RiskLevel = (typeof RISK_LEVELS)[number];
export const PACKAGE_CODES = ['basic', 'standard', 'premium', 'custom'] as const;
export type PackageCode = (typeof PACKAGE_CODES)[number];
export const PRODUCT_CATEGORIES = ['containers', 'bags', 'safety', 'labels', 'cleaning', 'tools'] as const;
export type ProductCategory = (typeof PRODUCT_CATEGORIES)[number];
