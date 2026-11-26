import type { Inquiry, OrderStatus, PickupStatus, SubscriptionStatus } from '@medwaste/shared';
import type { TranslationKey } from '../../lib/i18n';
import { t } from '../../lib/i18n';

interface StatusMeta { classes: string; dot: string; label: TranslationKey }

export const statusBadgeMap = {
  subscription: {
    pending: { classes: 'border-status-ontheway/25 bg-status-ontheway/10 text-status-ontheway-text', dot: 'bg-status-ontheway', label: 'customerStatusPending' },
    active: { classes: 'border-status-completed/25 bg-status-completed/10 text-status-completed', dot: 'bg-status-completed', label: 'customerStatusActive' },
    expired: { classes: 'border-status-missed/25 bg-status-missed/10 text-status-missed-text', dot: 'bg-status-missed', label: 'customerStatusExpired' },
    cancelled: { classes: 'border-status-cancelled/25 bg-status-cancelled/10 text-status-cancelled-text', dot: 'bg-status-cancelled', label: 'customerStatusCancelled' },
  },
  pickup: {
    requested: { classes: 'border-status-assigned/25 bg-status-assigned/10 text-status-assigned', dot: 'bg-status-assigned', label: 'statusRequested' },
    scheduled: { classes: 'border-status-scheduled/25 bg-status-scheduled/10 text-status-scheduled', dot: 'bg-status-scheduled', label: 'statusScheduled' },
    collected: { classes: 'border-status-collected/25 bg-status-collected/10 text-status-collected', dot: 'bg-status-collected', label: 'statusCollected' },
    completed: { classes: 'border-status-completed/25 bg-status-completed/10 text-status-completed', dot: 'bg-status-completed', label: 'statusCompleted' },
    cancelled: { classes: 'border-status-cancelled/25 bg-status-cancelled/10 text-status-cancelled-text', dot: 'bg-status-cancelled', label: 'statusCancelled' },
    missed: { classes: 'border-status-missed/25 bg-status-missed/10 text-status-missed-text', dot: 'bg-status-missed', label: 'statusMissed' },
    rescheduled: { classes: 'border-status-rescheduled/25 bg-status-rescheduled/10 text-status-rescheduled', dot: 'bg-status-rescheduled', label: 'statusRescheduled' },
  },
  order: {
    placed: { classes: 'border-status-scheduled/25 bg-status-scheduled/10 text-status-scheduled', dot: 'bg-status-scheduled', label: 'customerStatusPlaced' },
    confirmed: { classes: 'border-status-accepted/25 bg-status-accepted/10 text-status-accepted-text', dot: 'bg-status-accepted', label: 'customerStatusConfirmed' },
    delivered: { classes: 'border-status-delivered/25 bg-status-delivered/10 text-status-delivered', dot: 'bg-status-delivered', label: 'customerStatusDelivered' },
    cancelled: { classes: 'border-status-cancelled/25 bg-status-cancelled/10 text-status-cancelled-text', dot: 'bg-status-cancelled', label: 'statusCancelled' },
  },
  inquiry: {
    new: { classes: 'border-status-scheduled/25 bg-status-scheduled/10 text-status-scheduled', dot: 'bg-status-scheduled', label: 'adminInquiryNew' },
    handled: { classes: 'border-status-completed/25 bg-status-completed/10 text-status-completed', dot: 'bg-status-completed', label: 'adminInquiryHandled' },
  },
} as const satisfies Record<'subscription', Record<SubscriptionStatus, StatusMeta>>
  & Record<'pickup', Record<PickupStatus, StatusMeta>>
  & Record<'order', Record<OrderStatus, StatusMeta>>
  & Record<'inquiry', Record<Inquiry['status'], StatusMeta>>;

type StatusBadgeProps =
  | { kind: 'subscription'; status: SubscriptionStatus }
  | { kind: 'pickup'; status: PickupStatus }
  | { kind: 'order'; status: OrderStatus }
  | { kind: 'inquiry'; status: Inquiry['status'] };

/** Every status is shown as a text label with a token-colored dot. */
export function StatusBadge({ kind, status }: StatusBadgeProps) {
  const meta = (statusBadgeMap[kind] as Record<string, StatusMeta>)[status];
  if (!meta) throw new Error(`Unsupported ${kind} status: ${status}`);
  return <span className={`inline-flex min-h-7 items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold ${meta.classes}`}>
    <span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${meta.dot}`} />
    {t(meta.label)}
  </span>;
}
