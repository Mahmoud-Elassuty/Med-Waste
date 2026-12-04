import { useEffect, useState, type ReactNode } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faBars, faCartShopping, faChevronDown, faGear, faRightFromBracket } from '@fortawesome/free-solid-svg-icons';
import { Logo } from './Logo';
import { LanguageToggle } from './LanguageToggle';
import { Button } from '../ui/Button';
import { Container } from '../ui/Container';
import { Drawer } from '../ui/Modal';
import { getDashboardPath, type UserRole } from '../../lib/routes';
import { openCartDrawer } from '../../lib/cart';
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
export function Navbar({ isAuthenticated, authLoading = false, role, cartCount, accountName, accountEmail, notificationAction, onSignOut }: {
  isAuthenticated: boolean;
  authLoading?: boolean;
  role?: UserRole;
  cartCount: number;
  accountName?: string;
  accountEmail?: string;
  notificationAction?: ReactNode;
  onSignOut?: () => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [compact, setCompact] = useState(() => typeof window !== 'undefined' && window.scrollY > 24);
  const solid = true;
  const dashboardPath = isAuthenticated ? getDashboardPath(role) : '/login?next=/app';
  const items = sharedItems.map((item) => item.label === 'navDashboard' ? { ...item, to: dashboardPath } : item);
  const foreground = solid ? 'text-teal-700' : 'text-white';
  const linkClasses = `rounded px-1 py-2 text-[12px] font-semibold uppercase tracking-[0.055em] transition-colors hover:text-signal-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500 ${foreground}`;

  useEffect(() => {
    const updateCompactState = () => setCompact(window.scrollY > 24);
    window.addEventListener('scroll', updateCompactState, { passive: true });
    return () => window.removeEventListener('scroll', updateCompactState);
  }, []);

  const renderLinks = (mobile = false) => items.map((item) => <NavLink
    key={item.label}
    to={item.to}
    onClick={mobile ? () => setMenuOpen(false) : undefined}
    className={({ isActive }) => `${mobile
      ? `rounded-xl px-4 py-3 text-sm font-semibold uppercase tracking-wider ${isActive ? 'bg-mist-100 text-teal-700' : 'text-ink-900 hover:bg-white-50'}`
      : `${linkClasses} ${isActive ? 'border-b-2 border-signal-500' : ''}`}`}
  >{t(item.label)}</NavLink>);

  return <div dir="ltr" className="sticky top-0 z-40">
    <a href="#main-content" onClick={(event) => {
      const mainContent = document.getElementById('main-content');
      if (!mainContent) return;
      event.preventDefault();
      mainContent.focus();
      mainContent.scrollIntoView?.({ behavior: 'instant', block: 'start' });
      window.history.replaceState(null, '', '#main-content');
    }} className="sr-only z-[60] rounded-full bg-signal-500 px-4 py-2 font-semibold text-ink-900 focus:not-sr-only focus:fixed focus:left-4 focus:top-4">{t('navSkip')}</a>
    <header className={`border-b border-transparent transition-[min-height,box-shadow] duration-300 motion-reduce:transition-none ${compact ? 'min-h-16' : 'min-h-20'} ${solid ? 'border-mist-100 bg-white shadow-sm' : 'bg-ink-900/25 backdrop-blur-sm'}`} data-nav-state={solid ? 'solid' : 'transparent'} data-nav-compact={compact}>
      <Container className={`relative flex max-w-[1600px] items-center justify-between gap-1 transition-[min-height] duration-300 motion-reduce:transition-none sm:gap-2 lg:px-10 2xl:gap-5 2xl:px-12 ${compact ? 'min-h-16' : 'min-h-20'}`}>
        <Link to="/" aria-label={t('logoHome')} className="group/brand min-w-0 justify-self-start rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500"><Logo tone={solid ? 'onLight' : 'onDark'} size={compact ? 'sm' : 'responsive'} animateRing className="transition-[gap] duration-300 motion-reduce:transition-none" /></Link>
        <nav aria-label={t('navPrimary')} className="absolute left-1/2 hidden -translate-x-1/2 items-center gap-2 2xl:flex 2xl:gap-4">{renderLinks()}</nav>
        <div className="ml-auto flex min-w-0 items-center justify-self-end gap-1 sm:gap-2 lg:gap-3">
          <CartButton label={t('navCart')} count={cartCount} dark={!solid} />
          {notificationAction}
          <LanguageToggle className="hidden sm:inline-flex" />
          {authLoading
            ? <div aria-hidden="true" className="hidden h-11 w-11 rounded-full border border-mist-100 bg-mist-100 sm:block 2xl:w-56" />
            : isAuthenticated
            ? <AccountMenu className="hidden 2xl:block" role={role} name={accountName} email={accountEmail} onSignOut={onSignOut} />
            : <div className="hidden items-center gap-3 2xl:flex">
              <Link className={linkClasses} to="/login">{t('navLogin')}</Link>
              <Button size="sm" to="/register">{t('navGetStarted')}</Button>
            </div>}
          {isAuthenticated && <AccountMenu className="hidden sm:block 2xl:hidden" compact role={role} name={accountName} email={accountEmail} onSignOut={onSignOut} />}
          <button type="button" onClick={() => setMenuOpen(true)} aria-label={t('navOpenMenu')} className={`grid h-11 w-11 shrink-0 place-items-center rounded-full 2xl:hidden ${foreground} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500`}><FontAwesomeIcon icon={faBars} aria-hidden="true" /></button>
        </div>
      </Container>
    </header>
    <Drawer open={menuOpen} onOpenChange={setMenuOpen} title={t('navMenu')} side="right" className="public-nav-drawer grid-rows-[auto_minmax(0,1fr)]">
      <div className="flex min-h-0 flex-col overflow-y-auto">
        <LanguageToggle className="mb-4" onChange={() => setMenuOpen(false)} />
        <nav aria-label={t('navMobile')} className="grid gap-2">{renderLinks(true)}</nav>
        {authLoading
          ? <div aria-hidden="true" className="mt-auto h-11 rounded-full bg-mist-100" />
          : isAuthenticated
          ? <div className="mt-auto grid gap-1 border-t border-mist-100 pt-3">
              <p className="truncate px-3 text-sm font-semibold text-ink-900">{accountName ?? t('navAccount')}</p>
              {accountEmail && <p className="truncate px-3 text-[11px] text-slate-500">{accountEmail}</p>}
              <Link to={role === 'admin' ? '/admin/settings' : '/app/settings'} onClick={() => setMenuOpen(false)} className="flex min-h-10 items-center gap-2 rounded-xl px-3 text-sm text-ink-900 hover:bg-white-50"><FontAwesomeIcon icon={faGear} aria-hidden="true" />{t('navProfileSettings')}</Link>
              <button type="button" onClick={() => { setMenuOpen(false); onSignOut?.(); }} className="flex min-h-10 items-center gap-2 rounded-xl px-3 text-left text-sm text-ink-900 hover:bg-white-50"><FontAwesomeIcon icon={faRightFromBracket} aria-hidden="true" />{t('navSignOut')}</button>
            </div>
          : <div className="mt-auto grid gap-2 border-t border-mist-100 pt-4">
            <Link onClick={() => setMenuOpen(false)} to="/login" className="rounded-xl px-4 py-3 text-sm font-semibold text-ink-900">{t('navLogin')}</Link>
            <Button to="/register" onClick={() => setMenuOpen(false)}>{t('navGetStarted')}</Button>
          </div>}
      </div>
    </Drawer>
  </div>;
}

function AccountMenu({ role, name, email, onSignOut, compact = false, className = '' }: {
  role?: UserRole;
  name?: string;
  email?: string;
  onSignOut?: () => void;
  compact?: boolean;
  className?: string;
}) {
  const displayName = name?.trim() || t('navAccount');
  const settingsPath = role === 'admin' ? '/admin/settings' : '/app/settings';
  return <details className={`group relative ${className}`}>
    <summary aria-label={t('navAccountMenu')} className="flex min-h-11 max-w-64 cursor-pointer list-none items-center gap-2 rounded-full border border-mist-100 bg-white px-2 py-1.5 text-ink-900 transition-colors hover:border-teal-700 hover:bg-white-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500 [&::-webkit-details-marker]:hidden">
      <span aria-hidden="true" className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-teal-900 font-semibold text-white">{displayName.charAt(0).toUpperCase()}</span>
      {!compact && <span className="min-w-0 truncate text-sm font-semibold">{displayName}</span>}
      <FontAwesomeIcon aria-hidden="true" icon={faChevronDown} className="shrink-0 text-xs text-slate-500 transition-transform group-open:rotate-180 motion-reduce:transition-none" />
    </summary>
    <div className="absolute right-0 top-full z-50 mt-2 w-64 rounded-2xl border border-mist-100 bg-white p-2 text-left shadow-lg">
      <p className="truncate px-3 py-2 text-xs text-slate-500">{email ?? displayName}</p>
      <Link to={settingsPath} className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium text-ink-900 transition-colors hover:bg-white-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500">
        <FontAwesomeIcon aria-hidden="true" icon={faGear} className="text-teal-700" />{t('navProfileSettings')}
      </Link>
      <button type="button" onClick={onSignOut} className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-medium text-ink-900 transition-colors hover:bg-white-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500">
        <FontAwesomeIcon aria-hidden="true" icon={faRightFromBracket} className="text-teal-700" />{t('navSignOut')}
      </button>
    </div>
  </details>;
}

function CartButton({ label, count, dark }: { label: string; count: number; dark: boolean }) {
  return <button type="button" onClick={openCartDrawer} aria-label={count > 0 ? `${label}, ${count}` : label} className={`relative grid h-11 w-11 shrink-0 place-items-center rounded-full border ${dark ? 'border-white/25 text-white hover:bg-white/10' : 'border-mist-100 bg-white-50 text-teal-700 hover:border-teal-700/30 hover:bg-mist-100'} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500`}>
    <FontAwesomeIcon icon={faCartShopping} aria-hidden="true" />
    {count > 0 && <span aria-hidden="true" className="absolute right-0 top-0 grid min-h-5 min-w-5 place-items-center rounded-full bg-signal-500 px-1 text-[10px] font-bold text-ink-900">{count > 99 ? t('navCountMany') : count}</span>}
  </button>;
}
