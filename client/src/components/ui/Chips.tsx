import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faCalendarCheck, faCheck, faCircleExclamation, faCircleXmark, faClock, faTriangleExclamation } from '@fortawesome/free-solid-svg-icons';
import type { PickupStatus, RiskLevel, WasteType } from '@medwaste/shared';
import { t, type TranslationKey } from '../../lib/i18n';

const statusMeta: Record<PickupStatus, { classes: string; icon: typeof faCheck; label: TranslationKey }> = {
  requested: { classes: 'border-status-scheduled/25 bg-status-scheduled/10 text-status-scheduled', icon: faClock, label: 'statusRequested' },
  scheduled: { classes: 'border-status-scheduled/25 bg-status-scheduled/10 text-status-scheduled', icon: faCalendarCheck, label: 'statusScheduled' },
  collected: { classes: 'border-status-collected/25 bg-status-collected/10 text-status-collected', icon: faCheck, label: 'statusCollected' },
  completed: { classes: 'border-status-completed/25 bg-status-completed/10 text-status-completed', icon: faCheck, label: 'statusCompleted' },
  cancelled: { classes: 'border-status-cancelled/25 bg-status-cancelled/10 text-status-cancelled', icon: faCircleXmark, label: 'statusCancelled' },
  missed: { classes: 'border-status-missed/25 bg-status-missed/10 text-status-missed', icon: faCircleExclamation, label: 'statusMissed' },
  rescheduled: { classes: 'border-status-rescheduled/25 bg-status-rescheduled/10 text-status-rescheduled', icon: faClock, label: 'statusRescheduled' },
};

const wasteMeta: Record<WasteType, { dot: string; label: TranslationKey }> = {
  infectious: { dot: 'bg-waste-infectious', label: 'wasteInfectious' }, sharps: { dot: 'bg-waste-sharps', label: 'wasteSharps' },
  pathological: { dot: 'bg-waste-pathological', label: 'wastePathological' }, pharmaceutical: { dot: 'bg-waste-pharmaceutical', label: 'wastePharmaceutical' },
  chemical: { dot: 'bg-waste-chemical', label: 'wasteChemical' }, general: { dot: 'bg-waste-general', label: 'wasteGeneral' },
};

/** Pickup state chip with an icon and visible localized label. */
export function StatusChip({ status, className = '' }: { status: PickupStatus; className?: string }) {
  const meta = statusMeta[status];
  return <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${meta.classes} ${className}`}><FontAwesomeIcon icon={meta.icon} aria-hidden="true" />{t(meta.label)}</span>;
}

/** Waste stream chip with a visible color dot and text label. */
export function WasteChip({ type, className = '' }: { type: WasteType; className?: string }) {
  const meta = wasteMeta[type];
  return <span className={`inline-flex items-center gap-2 rounded-full border border-mist-100 bg-white px-3 py-1 text-xs font-semibold text-ink-900 ${className}`}><span aria-hidden="true" className={`h-2.5 w-2.5 rounded-full ${meta.dot}`} />{t(meta.label)}</span>;
}

const riskMeta: Record<RiskLevel, { classes: string; icon: typeof faTriangleExclamation; label: TranslationKey }> = {
  high: { classes: 'text-waste-infectious', icon: faTriangleExclamation, label: 'riskHigh' },
  medium: { classes: 'text-ink-900', icon: faCircleExclamation, label: 'riskMedium' },
  low: { classes: 'text-teal-700', icon: faCheck, label: 'riskLow' },
};

/** Risk badge with icon and visible localized text. */
export function RiskBadge({ level }: { level: RiskLevel }) {
  const meta = riskMeta[level];
  return <span className={`inline-flex items-center gap-1.5 rounded-full bg-mist-100 px-3 py-1 text-xs font-bold ${meta.classes}`}><FontAwesomeIcon icon={meta.icon} aria-hidden="true" />{t(meta.label)}</span>;
}
