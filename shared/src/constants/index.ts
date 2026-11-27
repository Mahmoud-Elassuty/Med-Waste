export const ROLES = ['customer', 'admin'] as const;
export type Role = (typeof ROLES)[number];

export const PICKUP_STATUSES = [
  'requested', 'scheduled', 'collected', 'completed', 'cancelled', 'missed', 'rescheduled',
] as const;
export type PickupStatus = (typeof PICKUP_STATUSES)[number];

export const PICKUP_ACTIONS = ['schedule', 'collect', 'complete', 'cancel', 'miss', 'reschedule'] as const;
export type PickupAction = (typeof PICKUP_ACTIONS)[number];

export const PICKUP_TYPES = ['scheduled', 'extra'] as const;
export type PickupType = (typeof PICKUP_TYPES)[number];
export const SLOTS = ['morning', 'evening'] as const;
export type Slot = (typeof SLOTS)[number];

export const SUBSCRIPTION_STATUSES = ['pending', 'active', 'expired', 'cancelled'] as const;
export type SubscriptionStatus = (typeof SUBSCRIPTION_STATUSES)[number];
export const RENEWAL_WINDOW_DAYS = 7;
/** Visible catalog products at or below this stock level need attention. */
export const LOW_STOCK_THRESHOLD = 10;

export const SUBSCRIPTION_EVENT_TYPES = ['activated', 'extended', 'package_changed', 'cancelled', 'expired', 'reactivated'] as const;
export type SubscriptionEventType = (typeof SUBSCRIPTION_EVENT_TYPES)[number];

export const INQUIRY_TYPES = ['contact', 'plan_change', 'renewal'] as const;
export type InquiryType = (typeof INQUIRY_TYPES)[number];

export const ORDER_STATUSES = ['placed', 'confirmed', 'delivered', 'cancelled'] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const WASTE_TYPES = ['infectious', 'sharps', 'pathological', 'pharmaceutical', 'chemical', 'general'] as const;
export type WasteType = (typeof WASTE_TYPES)[number];
/** JavaScript weekday index for Saturday (Sunday = 0). */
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

export const API_ERROR_CODES = [
  'SUBSCRIPTION_REQUIRED', 'PICKUP_LIMIT_REACHED', 'INVALID_TRANSITION', 'VALIDATION_ERROR',
  'NOT_FOUND', 'UNAUTHORIZED', 'FORBIDDEN', 'INVALID_CREDENTIALS', 'RATE_LIMITED',
  'INTERNAL_SERVER_ERROR', 'SERVICE_UNAVAILABLE',
] as const;
export type ApiErrorCode = (typeof API_ERROR_CODES)[number];
