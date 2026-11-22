import { Link, Outlet, useLocation } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faBox, faCreditCard, faGauge, faTruck } from '@fortawesome/free-solid-svg-icons';
import { Navbar } from '../components/brand/Navbar';
import { Footer } from '../components/brand/Footer';
import { Container } from '../components/ui/Container';
import { formatFooterCopyright, t } from '../lib/i18n';
import { useCurrentUser } from '../lib/auth/useCurrentUser';
import { useCartCount } from '../lib/cart';

const mobileNav = [
  { to: '/app/dashboard', label: 'navDashboard' as const, icon: faGauge }, { to: '/app/pickups', label: 'navPickups' as const, icon: faTruck },
  { to: '/app/orders', label: 'navOrders' as const, icon: faBox }, { to: '/app/billing', label: 'navBilling' as const, icon: faCreditCard },
];

/** Customer shell with compact footer and fixed mobile bottom navigation. */
export function CustomerLayout() {
  const { pathname } = useLocation();
  const currentUser = useCurrentUser();
  const cartCount = useCartCount();
  return <div className="min-h-screen bg-white-50"><Navbar isAuthenticated={Boolean(currentUser)} role={currentUser?.role ?? 'customer'} cartCount={cartCount} /><main id="main-content" tabIndex={-1} className="min-h-[65vh] pb-24 md:pb-0"><Outlet /></main>
    <nav aria-label={t('navCustomer')} className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-mist-100 bg-white/95 pb-[env(safe-area-inset-bottom)] shadow-lg backdrop-blur md:hidden">{mobileNav.map((item) => <Link key={item.to} to={item.to} aria-current={pathname === item.to ? 'page' : undefined} className={`grid min-h-16 content-center justify-items-center gap-1 text-[10px] font-semibold ${pathname === item.to ? 'text-teal-700' : 'text-slate-500'} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500`}><FontAwesomeIcon aria-hidden="true" icon={item.icon} className="text-base" />{t(item.label)}</Link>)}</nav>
    <div className="hidden md:block"><Footer compact /></div><div className="md:hidden"><Container className="py-3 pb-24 text-center text-[10px] text-slate-500">{formatFooterCopyright()}</Container></div>
  </div>;
}
