import { Link } from 'react-router-dom';
import { Card, PageHeader } from '../../../components/dashboard';
import { EmptyState } from '../../../components/ui/EmptyState';
import { t } from '../../../lib/i18n';

export function AdminPickupManifestsPage() {
  return <div className="grid min-w-0 gap-5 sm:gap-6">
    <PageHeader title={t('adminPickupManifestsComing')} subtitle={t('adminPickupManifestsDescription')} showTitle={false} />
    <nav aria-label={t('adminPickupSegmentLabel')} className="inline-flex w-fit gap-1 rounded-full border border-mist-100 bg-white p-1">
      <Link to="/admin/pickups" className="inline-flex min-h-10 items-center rounded-full px-4 text-sm font-semibold text-ink-900 hover:bg-mist-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500">{t('adminPickupsTitle')}</Link>
      <Link to="/admin/pickups/manifests" aria-current="page" className="inline-flex min-h-10 items-center rounded-full bg-ink-900 px-4 text-sm font-semibold text-white">{t('adminPickupsManifests')}</Link>
    </nav>
    <Card><EmptyState headingLevel={2} title={t('adminPickupManifestsComing')} description={t('adminPickupManifestsDescription')} /></Card>
  </div>;
}
