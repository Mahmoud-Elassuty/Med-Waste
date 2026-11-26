import { packageArraySchema, adminPackageEditSchema, type AdminPackagePatchInput, type Package } from './schemas/domain.js';
import { LOW_STOCK_THRESHOLD, RENEWAL_WINDOW_DAYS } from './constants/index.js';

export const DEFAULT_ADMIN_SETTINGS = { id: 'admin-settings', lowStockThreshold: LOW_STOCK_THRESHOLD, renewalWindowDays: RENEWAL_WINDOW_DAYS } as const;

/** Applies one validated edit and enforces the single-popular-plan rule atomically. */
export function applyAdminPackagePatch(packages: readonly Package[], id: string, patch: AdminPackagePatchInput): Package[] {
  const current = packages.find((item) => item.id === id);
  if (!current) throw new Error('Package was not found.');
  const next = adminPackageEditSchema.parse({ ...current, ...patch });
  return packageArraySchema.parse(packages.map((item) => item.id === id
    ? next
    : patch.isPopular ? { ...item, isPopular: false } : item));
}

export function visiblePackages(packages: readonly Package[]): Package[] {
  return packageArraySchema.parse(packages.filter(({ isActive }) => isActive));
}
