import type { Order, OrderStatus } from '@medwaste/shared';
import { t, type TranslationKey } from '../i18n';

export const orderStatusLabel: Record<OrderStatus, TranslationKey> = {
  placed: 'customerStatusPlaced', confirmed: 'customerStatusConfirmed', delivered: 'customerStatusDelivered', cancelled: 'statusCancelled',
};
export function orderItemsSummary(order: Order) {
  const names = order.items.slice(0, 2).map(({ name }) => name);
  const extra = order.items.length - names.length;
  return <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
    {names.map((name, index) => <span key={`${name}-${index}`} className="break-words">{name}</span>)}
    {extra > 0 && <span className="font-medium text-slate-500">{t('ordersMoreItems').replace('{count}', String(extra))}</span>}
  </span>;
}
