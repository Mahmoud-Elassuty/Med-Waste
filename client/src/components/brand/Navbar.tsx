import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faBell, faBars, faCartShopping, faUser } from '@fortawesome/free-solid-svg-icons';
import { Logo } from './Logo';
import { Button } from '../ui/Button';
import { Container } from '../ui/Container';
import { Drawer } from '../ui/Modal';
import { t, type TranslationKey } from '../../lib/i18n';
import { useCartCount } from '../../lib/cart';

type NavItem = { to: string; label: TranslationKey };
const publicItems: NavItem[] = [
  { to: '/packages', label: 'navPackages' }, { to: '/shop', label: 'navShop' }, { to: '/waste-guide', label: 'navWasteGuide' },
  { to: '/about', label: 'navAbout' }, { to: '/contact', label: 'navContact' },
];
const customerItems: NavItem[] = [
  { to: '/app/dashboard', label: 'navDashboard' }, { to: '/app/pickups', label: 'navPickups' },
  { to: '/app/orders', label: 'navOrders' }, { to: '/app/billing', label: 'navBilling' },
];

/** Public or customer navigation with fixed-height transparent/solid hero states. */
export function Navbar({ variant = 'public', hasHero = false, cartCount: providedCartCount, unreadCount = 0, user, previewState = 'auto' }: {
  variant?: 'public' | 'customer'; hasHero?: boolean; cartCount?: number; unreadCount?: number; user?: { name: string }; previewState?: 'auto' | 'transparent' | 'solid';
}) {
  const storedCartCount = useCartCount();
  const cartCount = providedCartCount ?? storedCartCount;
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => {
    if (previewState !== 'auto') return;
    const update = () => setScrolled(window.scrollY > 80);
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, [pathname, previewState]);
  const solid = previewState === 'solid' || (previewState === 'auto' && (!hasHero || scrolled));
  const items = variant === 'public' ? publicItems : customerItems;
  const foreground = solid ? 'text-teal-700' : 'text-white';
  const linkClasses = `rounded px-1 py-2 text-[11px] font-semibold uppercase tracking-[0.12em] transition-colors hover:text-signal-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500 ${foreground}`;
  const navLinks = items.map((item) => <NavLink key={item.to} to={item.to} aria-current={pathname === item.to ? 'page' : undefined} className={({ isActive }) => `${linkClasses} ${isActive ? 'border-b-2 border-signal-500' : ''}`}>{t(item.label)}</NavLink>);
  return <div className={hasHero ? 'fixed inset-x-0 top-0 z-40' : 'sticky top-0 z-40'}>
    <a href="#main-content" className="sr-only z-[60] rounded-full bg-signal-500 px-4 py-2 font-semibold text-ink-900 focus:not-sr-only focus:fixed focus:left-4 focus:top-4">{t('navSkip')}</a>
    <header className={`min-h-20 border-b border-transparent transition-colors duration-200 motion-reduce:transition-none ${solid ? 'border-mist-100 bg-white shadow-sm' : 'bg-ink-900/25 backdrop-blur-sm'}`} data-nav-state={solid ? 'solid' : 'transparent'}>
      <Container className="flex min-h-20 items-center justify-between gap-3">
        <Link to={variant === 'customer' ? '/app/dashboard' : '/'} aria-label={t('appName')} className="shrink-0"><Logo tone={solid ? 'onLight' : 'onDark'} size="responsive" /></Link>
        <nav aria-label={variant === 'customer' ? t('navCustomer') : t('navPrimary')} className="hidden items-center gap-4 lg:flex">{navLinks}</nav>
        {variant === 'public' ? <div className="hidden items-center gap-4 lg:flex"><Link className={linkClasses} to="/login">{t('navLogin')}</Link><Button size="sm" to="/app/dashboard">{t('navGetStarted')}</Button></div> : <div className="flex items-center gap-1.5">
          <IconLink to="/app/cart" label={t('navCart')} icon={faCartShopping} count={cartCount} dark={!solid} />
          <IconLink to="/app/notifications" label={t('navNotifications')} icon={faBell} count={unreadCount} dark={!solid} />
          <details className="relative hidden sm:block"><summary className={`${linkClasses} flex cursor-pointer list-none items-center gap-2`}><FontAwesomeIcon icon={faUser} aria-hidden="true" />{user?.name ?? t('navAccount')}</summary><div className="absolute right-0 top-full mt-2 grid min-w-44 gap-1 rounded-2xl border border-mist-100 bg-white p-2 text-ink-900 shadow-lg"><span className="px-3 py-2 text-xs text-slate-500">{user?.name ?? t('navAccount')}</span><Link to="/app/settings" className="rounded-xl px-3 py-2 text-sm hover:bg-mist-100">{t('navSettings')}</Link></div></details>
        </div>}
        <div className="flex items-center gap-2 lg:hidden">
          {variant === 'public' && <Button size="sm" to="/app/dashboard" className="px-3">{t('navGetStarted')}</Button>}
          <button type="button" onClick={() => setMenuOpen(true)} aria-label={t('navOpenMenu')} className={`grid h-11 w-11 place-items-center rounded-full ${foreground} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500`}><FontAwesomeIcon icon={faBars} aria-hidden="true" /></button>
        </div>
      </Container>
    </header>
    <Drawer open={menuOpen} onOpenChange={setMenuOpen} title={t('navMenu')} side="right">
      <nav aria-label={t('navMobile')} className="grid gap-2">{items.map((item) => <NavLink onClick={() => setMenuOpen(false)} key={item.to} to={item.to} className={({ isActive }) => `rounded-xl px-4 py-3 text-sm font-semibold uppercase tracking-wider ${isActive ? 'bg-mist-100 text-teal-700' : 'text-ink-900 hover:bg-white-50'}`}>{t(item.label)}</NavLink>)}
        {variant === 'public' ? <><Link onClick={() => setMenuOpen(false)} to="/login" className="rounded-xl px-4 py-3 text-sm font-semibold text-ink-900">{t('navLogin')}</Link><Button to="/app/dashboard" className="mt-2">{t('navGetStarted')}</Button></> : <><Link onClick={() => setMenuOpen(false)} to="/app/settings" className="rounded-xl px-4 py-3 text-sm font-semibold text-ink-900">{t('navSettings')}</Link><span className="px-4 py-2 text-sm text-slate-500">{user?.name ?? t('navAccount')}</span></>}
      </nav>
    </Drawer>
  </div>;
}

function IconLink({ to, label, icon, count, dark }: { to: string; label: string; icon: typeof faBell; count: number; dark: boolean }) {
  return <Link to={to} aria-label={count ? `${label}, ${count}` : label} className={`relative grid h-11 w-11 place-items-center rounded-full ${dark ? 'text-white hover:bg-white/10' : 'text-teal-700 hover:bg-mist-100'} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500`}><FontAwesomeIcon icon={icon} aria-hidden="true" />{count > 0 && <span className="absolute right-0 top-0 grid min-h-5 min-w-5 place-items-center rounded-full bg-signal-500 px-1 text-[10px] font-bold text-ink-900">{count > 99 ? t('navCountMany') : count}</span>}</Link>;
}
