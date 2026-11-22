import { Link, Outlet, useLocation } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faClockRotateLeft, faIdCard, faTruck } from '@fortawesome/free-solid-svg-icons';
import { Logo } from '../components/brand/Logo';
import { Container } from '../components/ui/Container';
import { t } from '../lib/i18n';

const navItems = [
  { to: '/driver', label: 'navToday' as const, icon: faTruck }, { to: '/driver/history', label: 'navHistory' as const, icon: faClockRotateLeft },
  { to: '/driver/profile', label: 'navProfile' as const, icon: faIdCard },
];

/** Mobile-first driver shell with 48px+ touch targets and a bottom navigation. */
export function DriverLayout() {
  const { pathname } = useLocation();
  return <div className="min-h-screen bg-white-50 pb-20 md:pb-0"><header className="bg-ink-900 text-white-50"><Container className="flex min-h-16 items-center justify-between"><Link to="/driver" aria-label={t('logoHome')}><Logo tone="onDark" size="sm" /></Link><span className="font-mono text-[10px] uppercase tracking-widest text-signal-500">{t('navDriverPortal')}</span></Container></header>
    <main id="main-content" tabIndex={-1} className="min-h-[70vh]"><Outlet /></main>
    <nav aria-label={t('navDriver')} className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-3 border-t border-mist-100 bg-white pb-[env(safe-area-inset-bottom)] md:static md:border-t-0">{navItems.map((item) => <Link key={item.to} to={item.to} aria-current={pathname === item.to ? 'page' : undefined} className={`grid min-h-16 place-content-center justify-items-center gap-1 text-xs font-semibold ${pathname === item.to ? 'text-teal-700' : 'text-slate-500'} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500`}><FontAwesomeIcon icon={item.icon} aria-hidden="true" className="text-lg" />{t(item.label)}</Link>)}</nav>
  </div>;
}
