import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faArrowRightFromBracket, faBars, faCartShopping, faChevronLeft, faChevronRight, faCircleInfo, faEnvelope } from '@fortawesome/free-solid-svg-icons';
import { Logo } from '../components/brand/Logo';
import { LogoMark } from '../components/brand/LogoMark';
import { Container } from '../components/ui/Container';
import { Drawer } from '../components/ui/Modal';
import { t } from '../lib/i18n';
import { dashboardNav, getDashboardPage, type DashboardNavItem } from '../lib/routes/dashboard';
import type { UserRole } from '../lib/routes';
import { useAuth } from '../lib/auth/AuthProvider';
import { useCartCount } from '../lib/cart';
import { NotificationBell } from '../components/dashboard/NotificationBell';
import { LanguageToggle } from '../components/brand/LanguageToggle';
import { useLocale } from '../lib/i18n/LocaleProvider';

const SIDEBAR_STORAGE_KEY = 'medwaste-dashboard-sidebar-collapsed';
const utilityLinks: readonly DashboardNavItem[] = [
  { to: '/about', label: 'navAbout', icon: faCircleInfo },
  { to: '/contact', label: 'navContact', icon: faEnvelope },
];

function readCollapsedSidebar() {
  try {
    return localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

/** Shared dashboard shell with a responsive, collapsible sidebar for both roles. */
export function DashboardShell({ role }: { role: UserRole }) {
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(readCollapsedSidebar);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const { pathname } = useLocation();
  const { user, logout } = useAuth();
  const { locale } = useLocale();
  const cartCount = useCartCount();
  const navItems = dashboardNav[role];
  const homePath = navItems[0]!.to;
  const currentPage = getDashboardPage(role, pathname);
  const navigationLabel = role === 'admin' ? 'navAdmin' : 'navCustomer';
  const accountName = role === 'admin' ? t('authUserAdmin') : user?.name ?? t('navCustomer');
  const closeDrawer = () => {
    if (!open) return;
    setOpen(false);
    window.requestAnimationFrame(() => menuButtonRef.current?.focus());
  };
  const handleDrawerOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (!nextOpen) window.requestAnimationFrame(() => menuButtonRef.current?.focus());
  };
  useEffect(() => {
    try {
      localStorage.setItem(SIDEBAR_STORAGE_KEY, String(collapsed));
    } catch {
      // Keep the sidebar usable if browser storage is blocked.
    }
  }, [collapsed]);

  const renderLinks = (compact: boolean) => <div className="grid gap-6">
    <nav aria-label={t(navigationLabel)} className="grid gap-1">
      <p className={`px-3 pb-1 font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-slate-500 ${compact ? 'md:sr-only' : ''}`}>{t('dashboardGroupWorkspace')}</p>
      {navItems.map((item) => <SidebarLink key={item.to} item={item} compact={compact} end={item.to === homePath} onClick={closeDrawer} />)}
    </nav>
    <nav aria-label={t('dashboardGroupCompany')} className="grid gap-1">
      <p className={`px-3 pb-1 font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-slate-500 ${compact ? 'md:sr-only' : ''}`}>{t('dashboardGroupCompany')}</p>
      {utilityLinks.map((item) => <SidebarLink key={item.to} item={item} compact={compact} onClick={closeDrawer} />)}
    </nav>
  </div>;

  const accountCard = (compact: boolean) => <div className="grid gap-2 border-t border-mist-100 pt-3">
    <section aria-label={t('authAccountMenu')} title={compact ? accountName : undefined} className={`flex min-w-0 items-center gap-3 rounded-2xl border border-mist-100 bg-white-50 p-3 ${compact ? 'md:justify-center md:border-transparent md:bg-transparent md:p-0' : ''}`}>
      <span aria-hidden="true" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-teal-700 font-semibold text-white">{accountName.slice(0, 1).toUpperCase()}</span>
      {!compact && <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold text-ink-900">{accountName}</span>
        <span className="block truncate text-xs text-slate-500">{user?.email ?? t(role === 'admin' ? 'authUserAdmin' : 'dashboardRoleCustomer')}</span>
      </span>}
    </section>
    <button type="button" title={compact ? t('authSignOut') : undefined} aria-label={t('authSignOut')} onClick={() => { void logout(); }} className={`group relative flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold text-ink-900 hover:bg-mist-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500 ${compact ? 'md:justify-center md:px-0' : ''}`}>
      <FontAwesomeIcon icon={faArrowRightFromBracket} aria-hidden="true" className="w-4 shrink-0" />
      <span className={compact ? 'md:sr-only' : ''}>{t('authSignOut')}</span>
    </button>
  </div>;

  return <div dir="ltr" className={`dashboard-shell min-h-screen overflow-x-clip bg-white-50 transition-[grid-template-columns] duration-[520ms] ease-[cubic-bezier(.22,1,.36,1)] motion-reduce:transition-none md:grid ${collapsed ? 'md:grid-cols-[72px_minmax(0,1fr)]' : 'md:grid-cols-[264px_minmax(0,1fr)]'}`}>
    <aside aria-label={t('dashboardSidebar')} className="sticky top-0 hidden h-screen min-h-screen w-full min-w-0 flex-col border-r border-mist-100 bg-white md:flex">
      <div className={`flex items-center overflow-hidden border-b border-mist-100 ${collapsed ? 'min-h-24 flex-col justify-center gap-1 px-1' : 'min-h-16 justify-between gap-2 px-4'}`}>
        <Link to="/" aria-label={t('logoHome')} title={collapsed ? t('appName') : undefined} className="flex min-w-0 shrink-0 items-center justify-center overflow-hidden whitespace-nowrap rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500">
          {collapsed ? <LogoMark className="h-8 w-8 shrink-0 text-ink-900" /> : <Logo size="sm" />}
        </Link>
        <button type="button" aria-label={t(collapsed ? 'dashboardExpandSidebar' : 'dashboardCollapseSidebar')} aria-expanded={!collapsed} title={t(collapsed ? 'dashboardExpandSidebar' : 'dashboardCollapseSidebar')} onClick={() => setCollapsed((value) => !value)} className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-teal-700 hover:bg-mist-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500">
          <FontAwesomeIcon aria-hidden="true" icon={collapsed ? faChevronRight : faChevronLeft} />
        </button>
      </div>
      <div className="grid min-h-0 flex-1 content-between gap-4 overflow-x-clip overflow-y-auto p-3">
        {renderLinks(collapsed)}
        {accountCard(collapsed)}
      </div>
    </aside>
    <div className="min-w-0">
      <header className="sticky top-0 z-30 border-b border-mist-100 bg-white">
        <Container className="flex min-h-16 min-w-0 items-center gap-2 sm:gap-4">
          <h1 className="min-w-0 flex-1 truncate font-display text-lg text-ink-900 sm:text-xl">{t(currentPage.label)}</h1>
          {role === 'customer' && <LanguageToggle className="hidden sm:inline-flex" />}
          {role === 'customer' && <NotificationBell />}
          {role === 'customer' && <Link to="/shop" state={{ openCart: true }} aria-label={cartCount ? `${t('navCart')}, ${cartCount}` : t('navCart')} className="relative grid h-11 w-11 shrink-0 place-items-center rounded-full text-teal-700 hover:bg-mist-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500 md:hidden"><FontAwesomeIcon icon={faCartShopping} aria-hidden="true" />{cartCount > 0 && <span aria-hidden="true" className="absolute right-0 top-0 grid h-5 min-w-5 place-items-center rounded-full bg-signal-500 px-1 text-[10px] font-bold text-ink-900">{cartCount}</span>}</Link>}
          <button ref={menuButtonRef} type="button" aria-label={t('navOpenMenu')} aria-expanded={open} onClick={() => setOpen(true)} className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-teal-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500 md:hidden">
            <FontAwesomeIcon icon={faBars} aria-hidden="true" />
          </button>
        </Container>
      </header>
      <main key={locale} id="main-content" tabIndex={-1} className="min-h-[calc(100vh-4rem)] p-4 sm:p-6 lg:p-8"><Outlet context={role} /></main>
    </div>
    <Drawer open={open} onOpenChange={handleDrawerOpenChange} title={t(navigationLabel)} side="left" className="dashboard-sidebar-drawer" overlayClassName="dashboard-sidebar-overlay">
      <div className="grid min-h-full content-between gap-6">
        <div className="grid gap-5">
          <Link to="/" aria-label={t('logoHome')} onClick={closeDrawer} className="mb-2"><Logo size="sm" /></Link>
          {role === 'customer' && <LanguageToggle onChange={closeDrawer} />}
          {renderLinks(false)}
        </div>
        {accountCard(false)}
      </div>
    </Drawer>
  </div>;
}

function SidebarLink({ item, compact, end, onClick }: { item: DashboardNavItem; compact: boolean; end?: boolean; onClick: () => void }) {
  const label = t(item.label);
  return <NavLink
    aria-label={label}
    title={compact ? label : undefined}
    key={item.to}
    end={end}
    onClick={onClick}
    to={item.to}
    className={({ isActive }) => `group relative flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold transition-all duration-surface-enter motion-reduce:transition-none ${compact ? 'md:justify-center md:px-0' : ''} ${isActive ? 'bg-teal-700 text-white' : 'text-ink-900 hover:bg-mist-100'}`}
  >
    <FontAwesomeIcon icon={item.icon} aria-hidden="true" className="w-4 shrink-0" />
    <span className={compact ? 'md:sr-only' : ''}>{label}</span>
  </NavLink>;
}
