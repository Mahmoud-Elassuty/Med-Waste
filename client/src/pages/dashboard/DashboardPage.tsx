import { useLocation, useOutletContext } from 'react-router-dom';
import { RequestPickupAction } from '../../components/dashboard/RequestPickupAction';
import { EmptyState } from '../../components/ui/EmptyState';
import { t } from '../../lib/i18n';
import type { UserRole } from '../../lib/routes';
import { useSubscription } from '../../hooks/useCustomerData';

export function DashboardPage() {
  const role = useOutletContext<UserRole>();
  const { pathname } = useLocation();
  const showRequestPickup = role === 'customer' && pathname === '/app/pickups';
  const subscription = useSubscription(showRequestPickup);

  return <section className="grid gap-6">
    {showRequestPickup && <header className="flex justify-end"><RequestPickupAction subscription={subscription.data} /></header>}
    <EmptyState headingLevel={2} title={t('emptyTitle')} description={t('emptyDescription')} />
  </section>;
}
