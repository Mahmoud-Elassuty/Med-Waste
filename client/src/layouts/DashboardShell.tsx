import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faBars, faChevronDown } from '@fortawesome/free-solid-svg-icons';
import { Logo } from '../components/brand/Logo';
import { Container } from '../components/ui/Container';
import { Drawer } from '../components/ui/Modal';
import { t } from '../lib/i18n';
import { dashboardNav, getDashboardPage } from '../lib/routes/dashboard';
import type { UserRole } from '../lib/routes';
import { useAuth } from '../lib/auth/AuthProvider';
import { getProfile } from '../lib/api';

/** Shared customer/admin shell, retaining the existing sidebar, topbar, and mobile drawer layout. */
export function DashboardShell({ role }: { role: UserRole }) {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const { user, logout } = useAuth();
  const [facilityName, setFacilityName] = useState<string | null>(null);
  const navItems = dashboardNav[role];
  const homePath = navItems[0]!.to;
  const currentPage = getDashboardPage(role, pathname);
  const navigationLabel = role === 'admin' ? 'navAdmin' : 'navCustomer';
  const settingsPath = navItems.find(({ label }) => label === 'navSettings')?.to ?? homePath;
  const accountName = role === 'admin' ? t('authUserAdmin') : facilityName ?? user?.name ?? t('navCustomer');

  useEffect(() => {
    let active = true;
    if (user?.role !== 'customer') {
      setFacilityName(null);
      return () => { active = false; };
    }
    void getProfile().then((profile) => { if (active) setFacilityName(profile.facilityName); }).catch(() => {
      if (active) setFacilityName(null);
    });
    return () => { active = false; };
  }, [user?.id, user?.role]);
  const sideLinks = <nav aria-label={t(navigationLabel)} className="grid gap-1">{navItems.map((item) => <NavLink
    key={item.to}
    end={item.to === homePath}
    onClick={() => setOpen(false)}
    to={item.to}
    className={({ isActive }) => `flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold ${isActive ? 'bg-teal-700 text-white' : 'text-ink-900 hover:bg-mist-100'}`}
  ><FontAwesomeIcon icon={item.icon} aria-hidden="true" className="w-4" />{t(item.label)}</NavLink>)}</nav>;

  return <div className="min-h-screen bg-white-50 md:grid md:grid-cols-[16rem_1fr]">
    <aside className="hidden border-r border-mist-100 bg-white p-4 md:block">
      <Link to={homePath} aria-label={t('logoHome')} className="mb-8 block px-2 py-3"><Logo size="sm" /></Link>
      {sideLinks}
    </aside>
    <div className="min-w-0">
      <header className="sticky top-0 z-30 border-b border-mist-100 bg-white">
        <Container className="flex min-h-16 items-center gap-4">
          <button type="button" aria-label={t('navOpenMenu')} aria-expanded={open} onClick={() => setOpen(true)} className="grid h-11 w-11 place-items-center rounded-full text-teal-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500 md:hidden">
            <FontAwesomeIcon icon={faBars} aria-hidden="true" />
          </button>
          <h1 className="font-display text-xl text-ink-900">{t(currentPage.label)}</h1>
          <span className="ml-auto hidden font-mono text-[10px] uppercase tracking-widest text-slate-500 sm:block">{t(navigationLabel)}</span>
          <details className="relative shrink-0">
            <summary aria-label={`${t('authAccountMenu')}: ${accountName}`} className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-full border border-mist-100 bg-white px-3 text-sm font-semibold text-ink-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500 [&::-webkit-details-marker]:hidden">
              <span className="grid h-7 w-7 place-items-center rounded-full bg-teal-700 text-xs text-white">{accountName.slice(0, 1).toUpperCase()}</span>
              <span className="max-w-16 truncate sm:max-w-40">{accountName}</span>
              <FontAwesomeIcon aria-hidden="true" icon={faChevronDown} className="w-3 text-slate-500" />
            </summary>
            <div className="absolute right-0 top-full z-40 mt-2 grid min-w-56 gap-1 rounded-2xl border border-mist-100 bg-white p-2 shadow-lg">
              <p className="truncate px-3 py-2 text-xs text-slate-500">{user?.email}</p>
              <Link to={settingsPath} className="rounded-xl px-3 py-2 text-sm font-medium text-ink-900 hover:bg-mist-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500">{t('authAccountSettings')}</Link>
              <button type="button" onClick={() => { void logout(); }} className="min-h-11 rounded-xl px-3 text-left text-sm font-semibold text-teal-700 hover:bg-mist-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500">{t('authSignOut')}</button>
            </div>
          </details>
        </Container>
      </header>
      <main id="main-content" tabIndex={-1} className="min-h-[calc(100vh-4rem)] p-4 sm:p-6 lg:p-8"><Outlet context={role} /></main>
    </div>
    <Drawer open={open} onOpenChange={setOpen} title={t(navigationLabel)} side="left">
      <Link to={homePath} aria-label={t('logoHome')} onClick={() => setOpen(false)} className="mb-2"><Logo size="sm" /></Link>
      {sideLinks}
    </Drawer>
  </div>;
}
