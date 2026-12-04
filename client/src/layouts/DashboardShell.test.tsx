import { afterEach, describe, expect, it } from 'vitest';
import { MemoryRouter, useLocation, useRoutes } from 'react-router-dom';
import { axe } from 'vitest-axe';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { USER_ROLES } from '../lib/routes';
import { dashboardNav } from '../lib/routes/dashboard';
import { t } from '../lib/i18n';
import { createDashboardChildRoutes } from '../routes/dashboardRoutes';
import { router } from '../routes/router';
import { AdminLayout } from './AdminLayout';
import { CustomerLayout } from './CustomerLayout';
import { DashboardPage } from '../pages/dashboard/DashboardPage';

afterEach(() => { cleanup(); localStorage.clear(); });

const expectedLabels = {
  customer: ['Overview', 'Pickups', 'Orders', 'Reports', 'Subscription', 'Settings'],
  admin: ['Overview', 'Customers', 'Pickups', 'Packages', 'Shop', 'Inquiries', 'Settings'],
} as const;

function DashboardTestRoutes({ role }: { role: 'customer' | 'admin' }) {
  const root = role === 'admin' ? '/admin' : '/app';
  const layout = role === 'admin' ? <AdminLayout /> : <CustomerLayout />;
  return useRoutes([{
    path: root,
    element: layout,
    children: createDashboardChildRoutes(role, <DashboardPage />),
  }]);
}

function LocationProbe() {
  const { pathname } = useLocation();
  return <output data-testid="dashboard-location">{pathname}</output>;
}

function renderDashboard(role: 'customer' | 'admin', path: string = dashboardNav[role][0]!.to) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity, gcTime: Infinity } } });
  return render(<QueryClientProvider client={queryClient}><MemoryRouter initialEntries={[path]}>
    <LocationProbe />
    <DashboardTestRoutes role={role} />
  </MemoryRouter></QueryClientProvider>);
}

describe('dashboard shell navigation', () => {
  it('uses exactly the customer and admin role union', () => {
    expect(USER_ROLES).toEqual(['customer', 'admin']);
  });

  it('registers the customer shell at /app and keeps /app/dashboard as a compatibility redirect', () => {
    const customerRoute = router.routes.flatMap((route) => route.children ?? []).find((route) => route.path === '/app');
    expect(customerRoute?.children?.some((route) => route.path === 'dashboard')).toBe(true);
  });

  it('registers only the allowed admin routes and no driver shell route', () => {
    const appRoutes = router.routes.flatMap((route) => route.children ?? []);
    expect(appRoutes.some((route) => route.path === '/driver')).toBe(false);
    const adminRoute = appRoutes.find((route) => route.path === '/admin');
    expect(adminRoute?.children?.map((route) => route.path).filter((path): path is string => Boolean(path) && path !== '*').slice(0, 7)).toEqual([
      'overview', 'customers', 'pickups', 'packages', 'shop', 'inquiries', 'settings',
    ]);
    expect(adminRoute?.children?.map((route) => route.path)).toContain('pickups/manifests');
    expect(adminRoute?.children?.map((route) => route.path)).toContain('pickups/:pickupId');
  });

  it.each(['customer', 'admin'] as const)('shows the exact %s navigation with distinct icons and a gear for Settings', (role) => {
    renderDashboard(role);
    const navigation = screen.getByRole('navigation', { name: t(role === 'admin' ? 'navAdmin' : 'navCustomer') });
    expect(within(navigation).getAllByRole('link').map((link) => link.textContent?.trim())).toEqual(expectedLabels[role]);
    const iconNames = dashboardNav[role].map(({ icon }) => icon.iconName);
    expect(new Set(iconNames).size).toBe(iconNames.length);
    expect(dashboardNav[role][dashboardNav[role].length - 1]?.icon.iconName).toBe('gear');
  });

  it('adds About and Contact in a separate company group without changing dashboard nav items', () => {
    renderDashboard('customer');
    const companyNavigation = screen.getByRole('navigation', { name: t('dashboardGroupCompany') });
    expect(within(companyNavigation).getByRole('link', { name: 'About' })).toHaveAttribute('href', '/about');
    expect(within(companyNavigation).getByRole('link', { name: 'Contact' })).toHaveAttribute('href', '/contact');
    expect(dashboardNav.customer.map(({ label }) => t(label))).toEqual(expectedLabels.customer);
  });

  it.each(['customer', 'admin'] as const)('links the %s dashboard brand back to the public homepage', async (role) => {
    const user = userEvent.setup();
    renderDashboard(role);
    expect(screen.getByRole('link', { name: t('logoHome') })).toHaveAttribute('href', '/');

    await user.click(screen.getByRole('button', { name: t('navOpenMenu') }));
    const drawer = await screen.findByRole('dialog');
    expect(within(drawer).getByRole('link', { name: t('logoHome') })).toHaveAttribute('href', '/');
  });

  it('collapses to an icon rail and restores the saved state', async () => {
    const user = userEvent.setup();
    const first = renderDashboard('customer');
    expect(screen.getByRole('complementary', { name: t('dashboardSidebar') }).parentElement).toHaveClass('overflow-x-clip', 'transition-[grid-template-columns]');
    const collapse = screen.getByRole('button', { name: t('dashboardCollapseSidebar') });
    await user.click(collapse);
    expect(screen.getByRole('button', { name: t('dashboardExpandSidebar') })).toHaveAttribute('aria-expanded', 'false');
    expect(localStorage.getItem('medwaste-dashboard-sidebar-collapsed')).toBe('true');
    const navigation = screen.getByRole('navigation', { name: t('navCustomer') });
    expect(within(navigation).getByRole('link', { name: 'Overview' })).toBeInTheDocument();
    first.unmount();

    renderDashboard('customer');
    expect(screen.getByRole('button', { name: t('dashboardExpandSidebar') })).toHaveAttribute('aria-expanded', 'false');
  });

  it('closes the mobile drawer with Escape and restores focus to its menu button', async () => {
    const user = userEvent.setup();
    renderDashboard('customer');
    const menuButton = screen.getByRole('button', { name: t('navOpenMenu') });
    await user.click(menuButton);
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await waitFor(() => expect(menuButton).toHaveFocus());
  });

  it.each(['customer', 'admin'] as const)('keeps the topbar, active item, and page heading aligned for every %s nav route', async (role) => {
    const user = userEvent.setup();
    renderDashboard(role);
    const navigation = screen.getByRole('navigation', { name: t(role === 'admin' ? 'navAdmin' : 'navCustomer') });

    for (const item of dashboardNav[role]) {
      const link = within(navigation).getByRole('link', { name: t(item.label) });
      if (link.getAttribute('href') !== screen.getByTestId('dashboard-location').textContent) await user.click(link);
      await waitFor(() => {
        expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(t(item.label));
        expect(screen.getByRole('heading', { level: 2 }).textContent).toBe(t('emptyTitle'));
        expect(screen.queryByRole('heading', { level: 2, name: t(item.label) })).not.toBeInTheDocument();
        expect(link).toHaveAttribute('aria-current', 'page');
      });
      expect(within(navigation).getAllByRole('link').filter((navLink) => navLink.getAttribute('aria-current') === 'page')).toHaveLength(1);
      if (role === 'customer' && t(item.label) === 'Pickups') {
        expect(screen.getByRole('button', { name: t('requestPickup') })).toBeDisabled();
        expect(screen.getByText('Active subscription required')).toBeInTheDocument();
      } else {
        expect(screen.queryByRole('link', { name: t('requestPickup') })).not.toBeInTheDocument();
      }
    }
  });

  it('shows Request Pickup as the Pickups page title while keeping Pickups active', async () => {
    renderDashboard('customer', '/app/pickups/new');
    expect(await screen.findByRole('heading', { level: 1, name: t('requestPickup') })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: t('emptyTitle') })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 2, name: t('requestPickup') })).not.toBeInTheDocument();
    const navigation = screen.getByRole('navigation', { name: t('navCustomer') });
    expect(within(navigation).getByRole('link', { name: 'Pickups' })).toHaveAttribute('aria-current', 'page');
  });

  it('keeps Orders as the topbar title and active navigation item on order details', () => {
    renderDashboard('customer', '/app/orders/order-demo-1');
    expect(screen.getByRole('heading', { level: 1, name: 'Orders' })).toBeInTheDocument();
    const navigation = screen.getByRole('navigation', { name: t('navCustomer') });
    expect(within(navigation).getByRole('link', { name: 'Orders' })).toHaveAttribute('aria-current', 'page');
  });

  it.each(['/admin/shop/orders', '/admin/shop/orders/order-demo-1'])('keeps Shop title and active navigation at %s', (path) => {
    renderDashboard('admin', path);
    expect(screen.getByRole('heading', { level: 1, name: 'Shop' })).toBeInTheDocument();
    const navigation = screen.getByRole('navigation', { name: t('navAdmin') });
    expect(within(navigation).getByRole('link', { name: 'Shop' })).toHaveAttribute('aria-current', 'page');
  });

  it('redirects the legacy customer dashboard path to /app', async () => {
    renderDashboard('customer', '/app/dashboard');
    await waitFor(() => expect(screen.getByTestId('dashboard-location')).toHaveTextContent('/app'));
    expect(await screen.findByRole('heading', { level: 1, name: 'Overview' })).toBeInTheDocument();
    const navigation = screen.getByRole('navigation', { name: t('navCustomer') });
    expect(within(navigation).getByRole('link', { name: 'Overview' })).toHaveAttribute('aria-current', 'page');
  });

  it.each(['/admin/drivers', '/admin/payments', '/admin/reports', '/admin/waste-guide'])(
    'redirects removed admin route %s to Overview', async (path) => {
      renderDashboard('admin', path);
      await waitFor(() => expect(screen.getByTestId('dashboard-location')).toHaveTextContent('/admin/overview'));
      expect(await screen.findByRole('heading', { level: 1, name: 'Overview' })).toBeInTheDocument();
    },
  );

  it.each(['customer', 'admin'] as const)('passes axe for the %s shell', async (role) => {
    const { container } = renderDashboard(role);
    expect((await axe(container)).violations).toEqual([]);
  });
});
