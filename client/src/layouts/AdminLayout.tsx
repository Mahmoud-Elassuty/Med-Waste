import { useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faBars, faBox, faChartLine, faCreditCard, faGauge, faLeaf, faMessage, faPeopleGroup, faTruck, faUsersGear, faWallet } from '@fortawesome/free-solid-svg-icons';
import { Logo } from '../components/brand/Logo';
import { Container } from '../components/ui/Container';
import { Drawer } from '../components/ui/Modal';
import { t } from '../lib/i18n';

const adminItems = [
  { to: '/admin/overview', label: 'adminOverview' as const, icon: faGauge }, { to: '/admin/customers', label: 'adminCustomers' as const, icon: faPeopleGroup },
  { to: '/admin/packages', label: 'navPackages' as const, icon: faBox }, { to: '/admin/pickups', label: 'navPickups' as const, icon: faTruck },
  { to: '/admin/drivers', label: 'adminDrivers' as const, icon: faUsersGear }, { to: '/admin/shop', label: 'navShop' as const, icon: faWallet },
  { to: '/admin/payments', label: 'adminPayments' as const, icon: faCreditCard }, { to: '/admin/reports', label: 'adminReports' as const, icon: faChartLine },
  { to: '/admin/waste-guide', label: 'navWasteGuide' as const, icon: faLeaf }, { to: '/admin/inquiries', label: 'adminInquiries' as const, icon: faMessage },
  { to: '/admin/settings', label: 'navSettings' as const, icon: faUsersGear },
];

/** Admin shell with desktop sidebar and a modal navigation drawer on smaller screens. */
export function AdminLayout() {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const sideLinks = <nav aria-label={t('navAdmin')} className="grid gap-1">{adminItems.map((item) => <NavLink key={item.to} onClick={() => setOpen(false)} to={item.to} className={({ isActive }) => `flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold ${isActive ? 'bg-teal-700 text-white' : 'text-ink-900 hover:bg-mist-100'}`}><FontAwesomeIcon icon={item.icon} aria-hidden="true" className="w-4" />{t(item.label)}</NavLink>)}</nav>;
  const currentTitle = adminItems.find((item) => item.to === pathname)?.label ?? 'adminOverview';
  return <div className="min-h-screen bg-white-50 md:grid md:grid-cols-[16rem_1fr]">
    <aside className="hidden border-r border-mist-100 bg-white p-4 md:block"><Link to="/admin/overview" aria-label={t('logoHome')} className="mb-8 block px-2 py-3"><Logo size="sm" /></Link>{sideLinks}</aside>
    <div className="min-w-0"><header className="sticky top-0 z-30 border-b border-mist-100 bg-white"><Container className="flex min-h-16 items-center gap-4"><button type="button" aria-label={t('navOpenMenu')} onClick={() => setOpen(true)} className="grid h-11 w-11 place-items-center rounded-full text-teal-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500 md:hidden"><FontAwesomeIcon icon={faBars} aria-hidden="true" /></button><h1 className="font-display text-xl text-ink-900">{t(currentTitle)}</h1><span className="ml-auto font-mono text-[10px] uppercase tracking-widest text-slate-500">{t('navAdmin')}</span></Container></header>
      <main id="main-content" tabIndex={-1} className="min-h-[calc(100vh-4rem)] p-4 sm:p-6 lg:p-8"><Outlet /></main>
    </div>
    <Drawer open={open} onOpenChange={setOpen} title={t('navAdmin')} side="left"><Link to="/admin/overview" aria-label={t('logoHome')} onClick={() => setOpen(false)} className="mb-2"><Logo size="sm" /></Link>{sideLinks}</Drawer>
  </div>;
}
