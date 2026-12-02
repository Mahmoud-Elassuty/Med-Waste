import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { axe } from 'vitest-axe';
import { Navbar } from './Navbar';

afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllEnvs(); });

const sharedLinkNames = ['Dashboard', 'Packages', 'Shop', 'Waste Guide', 'About', 'Contact'];

function renderNavbar({ authenticated = false, role, cartCount = 0, path = '/' }: {
  authenticated?: boolean;
  role?: 'customer' | 'admin';
  cartCount?: number;
  path?: string;
} = {}) {
  const router = createMemoryRouter([
    { path: '/', element: <Navbar isAuthenticated={authenticated} role={role} cartCount={cartCount} accountName="Nile Family Clinic" accountEmail="mariam@example.test" onSignOut={() => undefined} />, handle: { hero: true } },
    { path: '*', element: <Navbar isAuthenticated={authenticated} role={role} cartCount={cartCount} accountName="Nile Family Clinic" accountEmail="mariam@example.test" onSignOut={() => undefined} /> },
  ], { initialEntries: [path] });
  return render(<RouterProvider router={router} />);
}

function primaryLinks(): string[] {
  return within(screen.getByRole('navigation', { name: 'Primary navigation' }))
    .getAllByRole('link').map((link) => link.textContent?.trim() ?? '');
}

describe('unified navbar', () => {
  it('shows the same links in the same order for guests and authenticated users', () => {
    renderNavbar();
    expect(primaryLinks()).toEqual(sharedLinkNames);
    expect(screen.getByRole('link', { name: 'MedWaste home' })).toHaveAttribute('href', '/');
    cleanup();
    renderNavbar({ authenticated: true, role: 'customer' });
    expect(primaryLinks()).toEqual(sharedLinkNames);
  });

  it('shows guest actions only for guests', () => {
    renderNavbar();
    expect(screen.getByRole('link', { name: 'Login' })).toHaveAttribute('href', '/login');
    expect(screen.getByRole('link', { name: 'Get Started' })).toHaveAttribute('href', '/register');
    cleanup();
    renderNavbar({ authenticated: true, role: 'customer' });
    expect(screen.queryByRole('link', { name: 'Login' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Get Started' })).not.toBeInTheDocument();
  });

  it.each([
    ['customer', '/app'],
    ['admin', '/admin'],
  ] as const)('sends the %s Dashboard link to its dashboard', (role, path) => {
    renderNavbar({ authenticated: true, role });
    expect(screen.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('href', path);
  });

  it('sends guest Dashboard to login with the requested next path', () => {
    renderNavbar();
    expect(screen.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('href', '/login?next=/app');
  });

  it('shows the signed-in facility account menu with settings and sign out', async () => {
    const user = userEvent.setup();
    const { container } = renderNavbar({ authenticated: true, role: 'customer' });
    expect(screen.getAllByText('Nile Family Clinic')).toHaveLength(1);
    await user.click(container.querySelector('summary[aria-label="Account menu"]')!);
    expect(screen.getAllByText('mariam@example.test')).toHaveLength(2);
    expect(screen.getAllByRole('link', { name: 'Settings' })[0]).toHaveAttribute('href', '/app/settings');
    expect(screen.getAllByRole('button', { name: 'Sign out' })[0]).toBeInTheDocument();
    expect(document.querySelector('[data-icon="bell"]')).toBeNull();
  });

  it('shows the cart count to guests and authenticated users', () => {
    renderNavbar({ cartCount: 4 });
    expect(screen.getByRole('button', { name: 'Cart, 4' })).toBeInTheDocument();
    expect(screen.getByText('4')).toBeInTheDocument();
    cleanup();
    renderNavbar({ authenticated: true, role: 'customer', cartCount: 4 });
    expect(screen.getByRole('button', { name: 'Cart, 4' })).toBeInTheDocument();
  });

  it('keeps the customer notification action visible in the public header at mobile sizes', () => {
    const router = createMemoryRouter([{
      path: '/',
      element: <Navbar isAuthenticated role="customer" cartCount={0} notificationAction={<button type="button" aria-label="Notifications" />} />,
    }]);
    const { container } = render(<RouterProvider router={router} />);
    const header = container.querySelector('header')!;
    const notification = screen.getByRole('button', { name: 'Notifications' });
    expect(header).toContainElement(notification);
    expect(notification.parentElement).toHaveClass('flex');
    expect(notification.parentElement).not.toHaveClass('hidden');
  });

  it('opens a mobile drawer with the shared links in the same order', async () => {
    const user = userEvent.setup();
    renderNavbar();
    expect(screen.getByRole('button', { name: 'Cart' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Open menu' }));
    const drawer = within(screen.getByRole('dialog'));
    const drawerNav = within(drawer.getByRole('navigation', { name: 'Mobile navigation' }));
    expect(drawerNav.getAllByRole('link').slice(0, 6).map((link) => link.textContent?.trim())).toEqual(sharedLinkNames);
    expect(drawer.getByRole('link', { name: 'Login' })).toBeInTheDocument();
    expect(drawer.getByRole('link', { name: 'Get Started' })).toBeInTheDocument();
  });

  it('keeps the original solid navbar in its own space above the hero', () => {
    renderNavbar({ path: '/' });
    const header = document.querySelector('header');
    expect(header).toHaveAttribute('data-nav-state', 'solid');
    expect(header).toHaveClass('bg-white');
    expect(header?.parentElement).toHaveClass('sticky', 'top-0');
    expect(header?.parentElement).not.toHaveClass('fixed');
  });

  it('passes vitest-axe accessibility checks', async () => {
    const router = createMemoryRouter([{ path: '/', element: <main id="main-content"><Navbar isAuthenticated={false} cartCount={0} /></main>, handle: { hero: true } }]);
    const { container } = render(<RouterProvider router={router} />);
    const results = await axe(container);
    expect(results.violations).toEqual([]);
  });
});
