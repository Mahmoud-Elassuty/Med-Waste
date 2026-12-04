import type { IconDefinition } from '@fortawesome/fontawesome-svg-core';
import { faBoxOpen, faBoxesStacked, faCalendarCheck, faChartPie, faCreditCard, faGauge, faGear, faHouse, faMessage, faPeopleGroup, faStore, faTruck } from '@fortawesome/free-solid-svg-icons';
import type { TranslationKey } from '../i18n';
import type { UserRole } from './index';

export interface DashboardNavItem {
  to: string;
  label: TranslationKey;
  icon: IconDefinition;
}

export const dashboardNav = {
  customer: [
    { to: '/app', label: 'customerOverview', icon: faHouse },
    { to: '/app/pickups', label: 'navPickups', icon: faTruck },
    { to: '/app/orders', label: 'navOrders', icon: faBoxOpen },
    { to: '/app/reports', label: 'customerReports', icon: faChartPie },
    { to: '/app/subscription', label: 'navSubscription', icon: faCreditCard },
    { to: '/app/settings', label: 'navSettings', icon: faGear },
  ],
  admin: [
    { to: '/admin/overview', label: 'adminOverview', icon: faGauge },
    { to: '/admin/customers', label: 'adminCustomers', icon: faPeopleGroup },
    { to: '/admin/pickups', label: 'navPickups', icon: faCalendarCheck },
    { to: '/admin/packages', label: 'navPackages', icon: faBoxesStacked },
    { to: '/admin/shop', label: 'navShop', icon: faStore },
    { to: '/admin/inquiries', label: 'adminInquiries', icon: faMessage },
    { to: '/admin/settings', label: 'navSettings', icon: faGear },
  ],
} as const satisfies Record<UserRole, readonly DashboardNavItem[]>;

export type DashboardPageDefinition = DashboardNavItem;

const requestPickupPage: DashboardPageDefinition = {
  to: '/app/pickups/new',
  label: 'requestPickup',
  icon: faTruck,
};

export function getDashboardPage(role: UserRole, pathname: string): DashboardPageDefinition {
  if (role === 'admin' && pathname.startsWith('/admin/shop/')) {
    return dashboardNav.admin.find(({ to }) => to === '/admin/shop')!;
  }
  if (role === 'customer' && pathname === requestPickupPage.to) return requestPickupPage;
  if (role === 'admin' && (pathname === '/admin/pickups' || pathname.startsWith('/admin/pickups/'))) {
    return dashboardNav.admin.find(({ to }) => to === '/admin/pickups')!;
  }
  if (role === 'customer' && pathname.startsWith('/app/pickups/')) {
    return dashboardNav.customer.find(({ to }) => to === '/app/pickups')!;
  }
  if (role === 'customer' && pathname.startsWith('/app/orders/')) {
    return dashboardNav.customer.find(({ to }) => to === '/app/orders')!;
  }
  return dashboardNav[role].find((item) => item.to === pathname) ?? dashboardNav[role][0]!;
}
