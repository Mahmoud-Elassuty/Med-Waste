import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useMatches } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faBars, faCartShopping } from '@fortawesome/free-solid-svg-icons';
import { Logo } from './Logo';
import { Button } from '../ui/Button';
import { Container } from '../ui/Container';
import { Drawer } from '../ui/Modal';
import { getDashboardPath, type UserRole } from '../../lib/routes';
import { t, type TranslationKey } from '../../lib/i18n';

type NavItem = { to: string; label: TranslationKey };

const sharedItems: NavItem[] = [
  { to: '', label: 'navDashboard' },
  { to: '/packages', label: 'navPackages' },
  { to: '/shop', label: 'navShop' },
  { to: '/waste-guide', label: 'navWasteGuide' },
  { to: '/about', label: 'navAbout' },
  { to: '/contact', label: 'navContact' },
];

/** Shared navigation for every account state; account-specific actions stay in dashboards. */
export function Navbar({ isAuthenticated, role, cartCount }: {
  isAuthenticated: boolean;
  role?: UserRole;
  cartCount: number;
}) {
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const { pathname } = useLocation();
  const hasHero = useMatches().some((match) => Boolean((match.handle as { hero?: boolean } | undefined)?.hero));
  const solid = !hasHero || scrolled;
  const dashboardPath = isAuthenticated ? getDashboardPath(role) : '/login?next=/app/dashboard';
  const items = sharedItems.map((item) => item.label === 'navDashboard' ? { ...item, to: dashboardPath } : item);
  const foreground = solid ? 'text-teal-700' : 'text-white';
  const linkClasses = `rounded px-1 py-2 text-[10px] font-semibold uppercase tracking-[0.1em] transition-colors hover:text-signal-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500 ${foreground}`;

  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 80);
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, [pathname]);

  const renderLinks = (mobile = false) => items.map((item) => <NavLink
    key={item.label}
    to={item.to}
    onClick={mobile ? () => setMenuOpen(false) : undefined}
    className={({ isActive }) => `${mobile
      ? `rounded-xl px-4 py-3 text-sm font-semibold uppercase tracking-wider ${isActive ? 'bg-mist-100 text-teal-700' : 'text-ink-900 hover:bg-white-50'}`
      : `${linkClasses} ${isActive ? 'border-b-2 border-signal-500' : ''}`}`}
  >{t(item.label)}</NavLink>);

  return <div className={hasHero ? 'fixed inset-x-0 top-0 z-40' : 'sticky top-0 z-40'}>
    <a href="#main-content" onClick={(event) => {
      const mainContent = document.getElementById('main-content');
      if (!mainContent) return;
      event.preventDefault();
      mainContent.focus();
      mainContent.scrollIntoView?.({ behavior: 'instant', block: 'start' });
      window.history.replaceState(null, '', '#main-content');
    }} className="sr-only z-[60] rounded-full bg-signal-500 px-4 py-2 font-semibold text-ink-900 focus:not-sr-only focus:fixed focus:left-4 focus:top-4">{t('navSkip')}</a>
    <header className={`min-h-20 border-b border-transparent transition-colors duration-200 motion-reduce:transition-none ${solid ? 'border-mist-100 bg-white shadow-sm' : 'bg-ink-900/25 backdrop-blur-sm'}`} data-nav-state={solid ? 'solid' : 'transparent'}>
      <Container className="flex min-h-20 items-center justify-between gap-3">
        <Link to="/" aria-label={t('logoHome')} className="shrink-0"><Logo tone={solid ? 'onLight' : 'onDark'} size="responsive" /></Link>
        <nav aria-label={t('navPrimary')} className="hidden items-center gap-3 lg:flex">{renderLinks()}</nav>
        <div className="flex items-center gap-2 lg:gap-3">
          <IconLink to="/app/cart" label={t('navCart')} count={cartCount} dark={!solid} />
          <div className="hidden h-11 w-48 items-center justify-end gap-3 lg:flex" aria-hidden={isAuthenticated || undefined}>
            <Link tabIndex={isAuthenticated ? -1 : undefined} className={`${linkClasses} ${isAuthenticated ? 'invisible pointer-events-none' : ''}`} to="/login">{t('navLogin')}</Link>
            <Button tabIndex={isAuthenticated ? -1 : undefined} className={isAuthenticated ? 'invisible pointer-events-none' : ''} size="sm" to="/register">{t('navGetStarted')}</Button>
          </div>
          <button type="button" onClick={() => setMenuOpen(true)} aria-label={t('navOpenMenu')} className={`grid h-11 w-11 place-items-center rounded-full lg:hidden ${foreground} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500`}><FontAwesomeIcon icon={faBars} aria-hidden="true" /></button>
        </div>
      </Container>
    </header>
    <Drawer open={menuOpen} onOpenChange={setMenuOpen} title={t('navMenu')} side="right">
      <div className="flex h-[calc(100vh-7rem)] flex-col">
        <nav aria-label={t('navMobile')} className="grid gap-2">{renderLinks(true)}</nav>
        <div className="mt-auto grid gap-2 border-t border-mist-100 pt-4" aria-hidden={isAuthenticated || undefined}>
          <Link tabIndex={isAuthenticated ? -1 : undefined} onClick={() => setMenuOpen(false)} to="/login" className={`rounded-xl px-4 py-3 text-sm font-semibold text-ink-900 ${isAuthenticated ? 'invisible pointer-events-none' : ''}`}>{t('navLogin')}</Link>
          <Button tabIndex={isAuthenticated ? -1 : undefined} className={isAuthenticated ? 'invisible pointer-events-none' : ''} to="/register" onClick={() => setMenuOpen(false)}>{t('navGetStarted')}</Button>
        </div>
      </div>
    </Drawer>
  </div>;
}

function IconLink({ to, label, count, dark }: { to: string; label: string; count: number; dark: boolean }) {
  return <Link to={to} aria-label={count > 0 ? `${label}, ${count}` : label} className={`relative grid h-11 w-11 shrink-0 place-items-center rounded-full ${dark ? 'text-white hover:bg-white/10' : 'text-teal-700 hover:bg-mist-100'} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500`}>
    <FontAwesomeIcon icon={faCartShopping} aria-hidden="true" />
    {count > 0 && <span aria-hidden="true" className="absolute right-0 top-0 grid min-h-5 min-w-5 place-items-center rounded-full bg-signal-500 px-1 text-[10px] font-bold text-ink-900">{count > 99 ? t('navCountMany') : count}</span>}
  </Link>;
}
