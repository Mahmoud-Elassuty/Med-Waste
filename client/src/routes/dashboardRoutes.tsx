import type { ReactNode } from 'react';
import { Navigate, type RouteObject } from 'react-router-dom';
import type { UserRole } from '../lib/routes';
import { dashboardNav } from '../lib/routes/dashboard';

const dashboardRoot: Record<UserRole, string> = { customer: '/app', admin: '/admin' };

export interface CustomerDashboardPages {
  overview?: ReactNode;
  subscription?: ReactNode;
  pickups?: ReactNode;
  pickupDetail?: ReactNode;
  requestPickup?: ReactNode;
  orders?: ReactNode;
  reports?: ReactNode;
  orderDetail?: ReactNode;
  settings?: ReactNode;
}

export interface AdminDashboardPages {
  products?: ReactNode;
  orders?: ReactNode;
  orderDetail?: ReactNode;
  overview?: ReactNode;
  customers?: ReactNode;
  customerDetail?: ReactNode;
  pickups?: ReactNode;
  pickupDetail?: ReactNode;
  pickupManifests?: ReactNode;
  pickupManifestModal?: ReactNode;
  inquiries?: ReactNode;
  packages?: ReactNode;
  settings?: ReactNode;
}

/** Keep each dashboard route and its fallback behavior aligned with the role nav configuration. */
export function createDashboardChildRoutes(role: UserRole, page: ReactNode, customerPages: CustomerDashboardPages = {}, adminPages: AdminDashboardPages = {}): RouteObject[] {
  const root = dashboardRoot[role];
  const home = dashboardNav[role][0]!;
  const homeSegment = home.to === root ? null : home.to.slice(root.length + 1);
  const navRoutes = dashboardNav[role]
    .filter(({ to }) => homeSegment !== null || to !== home.to)
    .map(({ to, label }) => ({
      path: to.slice(root.length + 1),
      element: role === 'admin' && label === 'adminOverview' ? adminPages.overview ?? page
        : role === 'admin' && label === 'adminCustomers' ? adminPages.customers ?? page
        : role === 'admin' && label === 'navPickups' ? adminPages.pickups ?? page
        : role === 'admin' && label === 'navShop' ? adminPages.products ?? page
        : role === 'admin' && label === 'navPackages' ? adminPages.packages ?? page
        : role === 'admin' && label === 'adminInquiries' ? adminPages.inquiries ?? page
        : role === 'admin' && label === 'navSettings' ? adminPages.settings ?? page
        : role !== 'customer' ? page
          : label === 'navSubscription' ? customerPages.subscription ?? page
          : label === 'navPickups' ? customerPages.pickups ?? page
            : label === 'navOrders' ? customerPages.orders ?? page
              : label === 'customerReports' ? customerPages.reports ?? page
              : label === 'navSettings' ? customerPages.settings ?? page : page,
    }));

  return [
    homeSegment
      ? { index: true, element: <Navigate to={homeSegment} replace /> }
      : { index: true, element: role === 'customer' ? customerPages.overview ?? page : adminPages.overview ?? page },
    ...navRoutes,
    ...(role === 'admin' ? [{ path: 'shop/orders', element: adminPages.orders ?? page }, { path: 'shop/orders/:id', element: adminPages.orderDetail ?? page }] : []),
    ...(role === 'customer' ? [{ path: 'pickups/new', element: customerPages.requestPickup ?? page }] : []),
    ...(role === 'customer' ? [{ path: 'pickups/:pickupId', element: customerPages.pickupDetail ?? page }] : []),
    ...(role === 'customer' ? [{ path: 'orders/:id', element: customerPages.orderDetail ?? page }] : []),
    ...(role === 'admin' ? [{ path: 'pickups/manifests', element: adminPages.pickupManifests ?? page, children: [{ path: ':number', element: adminPages.pickupManifestModal ?? page }] }] : []),
    ...(role === 'admin' ? [{ path: 'customers/:id', element: adminPages.customerDetail ?? page }] : []),
    ...(role === 'admin' ? [{ path: 'pickups/:pickupId', element: adminPages.pickupDetail ?? page }] : []),
    ...(role === 'customer' ? [{ path: 'billing', element: <Navigate to={`${root}/subscription`} replace /> }] : []),
    ...(role === 'customer' ? [{ path: 'dashboard', element: <Navigate to={root} replace /> }] : []),
    // Removed legacy paths (including Admin Drivers, Payments, and Waste Guide) return to Overview.
    { path: '*', element: <Navigate to={home.to} replace /> },
  ];
}
