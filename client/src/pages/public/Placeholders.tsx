import { t } from '../../lib/i18n';

/** Public route placeholder; homepage content belongs to Phase 2. */
export function HomePage() { return <div className="grid min-h-[55vh] place-items-center bg-ink-900 px-4 text-center text-white-50"><h1 className="font-display text-4xl">{t('appName')}</h1><p className="mt-3 text-sm text-mist-100">{t('homePlaceholder')}</p></div>; }
/** Customer route placeholder. */
export function CustomerPlaceholder() { return <div className="mx-auto grid min-h-[60vh] max-w-5xl content-center gap-3 px-4"><h2 className="font-display text-4xl text-ink-900">{t('navDashboard')}</h2><p className="text-slate-500">{t('dashboardPlaceholder')}</p></div>; }
/** Driver route placeholder. */
export function DriverPlaceholder() { return <div className="mx-auto grid min-h-[60vh] max-w-5xl content-center gap-3 px-4"><h2 className="font-display text-4xl text-ink-900">{t('navToday')}</h2><p className="text-slate-500">{t('driverPlaceholder')}</p></div>; }
/** Admin route placeholder. */
export function AdminPlaceholder() { return <div className="grid min-h-[50vh] content-center gap-3"><h2 className="font-display text-4xl text-ink-900">{t('adminOverview')}</h2><p className="text-slate-500">{t('adminPlaceholder')}</p></div>; }
