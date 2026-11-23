import { useLocation, useOutletContext } from 'react-router-dom';
import { faPlus } from '@fortawesome/free-solid-svg-icons';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { t } from '../../lib/i18n';
import { getDashboardPage } from '../../lib/routes/dashboard';
import type { UserRole } from '../../lib/routes';

export function DashboardPage() {
  const role = useOutletContext<UserRole>();
  const { pathname } = useLocation();
  const page = getDashboardPage(role, pathname);
  const showRequestPickup = role === 'customer' && ['/app', '/app/pickups'].includes(pathname);

  return <section className="grid gap-6">
    <header className="flex flex-wrap items-center justify-between gap-4">
      <h2 className="font-display text-3xl font-semibold text-ink-900">{t(page.label)}</h2>
      {showRequestPickup && <Button to="/app/pickups/new" variant="primary" size="sm" leadingIcon={faPlus}>{t('requestPickup')}</Button>}
    </header>
    <EmptyState title={t('emptyTitle')} description={t('emptyDescription')} />
  </section>;
}
