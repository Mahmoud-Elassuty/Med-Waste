import { useId } from 'react';
import { faPlus } from '@fortawesome/free-solid-svg-icons';
import type { Subscription } from '@medwaste/shared';
import { Button } from '../ui/Button';
import { canRequestPickup } from '../../lib/customer/logic';
import { t } from '../../lib/i18n';

export function RequestPickupAction({ subscription }: { subscription: Subscription | null | undefined }) {
  const captionId = useId();
  if (canRequestPickup(subscription)) {
    return <Button to="/app/pickups/new" variant="primary" size="md" leadingIcon={faPlus}>{t('customerRequestPickup')}</Button>;
  }

  const caption = t('customerActiveSubscriptionRequired');
  return <div className="grid justify-items-start gap-1">
    <span title={caption} className="group relative inline-flex rounded-full">
      <Button type="button" variant="primary" size="md" leadingIcon={faPlus} disabled aria-describedby={captionId}>{t('customerRequestPickup')}</Button>
    </span>
    <span id={captionId} className="text-xs font-medium text-slate-500">{caption}</span>
  </div>;
}
