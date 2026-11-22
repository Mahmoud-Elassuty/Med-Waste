import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, renderHook, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { axe } from 'vitest-axe';
import { Navbar } from './Navbar';
import { useCurrentUser } from '../../lib/auth/useCurrentUser';

afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllEnvs(); });

const sharedLinkNames = ['Dashboard', 'Packages', 'Shop', 'Waste Guide', 'About', 'Contact'];

function renderNavbar({ authenticated = false, role, cartCount = 0, path = '/' }: {
  authenticated?: boolean;
  role?: 'customer' | 'driver' | 'admin';
  cartCount?: number;
  path?: string;
} = {}) {
  const router = createMemoryRouter([
    { path: '/', element: <Navbar isAuthenticated={authenticated} role={role} cartCount={cartCount} />, handle: { hero: true } },
    { path: '*', element: <Navbar isAuthenticated={authenticated} role={role} cartCount={cartCount} /> },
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
    expect(screen.getByRole('link', { name: 'Login' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Get Started' })).toHaveAttribute('href', '/register');
    cleanup();
    renderNavbar({ authenticated: true, role: 'driver' });
    expect(screen.queryByRole('link', { name: 'Login' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Get Started' })).not.toBeInTheDocument();
  });

  it.each([
    ['customer', '/app/dashboard'],
    ['driver', '/driver'],
    ['admin', '/admin/overview'],
  ] as const)('sends the %s Dashboard link to its dashboard', (role, path) => {
    renderNavbar({ authenticated: true, role });
    expect(screen.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('href', path);
  });

  it('sends guest Dashboard to login with the requested next path', () => {
    renderNavbar();
    expect(screen.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('href', '/login?next=/app/dashboard');
  });

  it('keeps account controls and notification icons out of the Navbar', () => {
    const { container } = renderNavbar({ authenticated: true, role: 'admin' });
    expect(screen.queryByRole('link', { name: /notifications|settings|sign out|account/i })).not.toBeInTheDocument();
    expect(container.querySelector('[data-icon="bell"], [data-icon="user"], [data-icon="gear"], [data-icon="right-from-bracket"]')).toBeNull();
  });

  it('shows the cart count to guests and authenticated users', () => {
    renderNavbar({ cartCount: 4 });
    expect(screen.getByRole('link', { name: 'Cart, 4' })).toBeInTheDocument();
    expect(screen.getByText('4')).toBeInTheDocument();
    cleanup();
    renderNavbar({ authenticated: true, role: 'customer', cartCount: 4 });
    expect(screen.getByRole('link', { name: 'Cart, 4' })).toBeInTheDocument();
  });

  it('opens a mobile drawer with the shared links in the same order', async () => {
    const user = userEvent.setup();
    renderNavbar();
    expect(screen.getByRole('link', { name: 'Cart' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Open menu' }));
    const drawer = within(screen.getByRole('dialog'));
    const drawerNav = within(drawer.getByRole('navigation', { name: 'Mobile navigation' }));
    expect(drawerNav.getAllByRole('link').slice(0, 6).map((link) => link.textContent?.trim())).toEqual(sharedLinkNames);
    expect(drawer.getByRole('link', { name: 'Login' })).toBeInTheDocument();
    expect(drawer.getByRole('link', { name: 'Get Started' })).toBeInTheDocument();
  });

  it('changes from transparent to solid only after scrolling past 80px on the hero', () => {
    let scrollY = 0;
    const previousDescriptor = Object.getOwnPropertyDescriptor(window, 'scrollY');
    Object.defineProperty(window, 'scrollY', { configurable: true, get: () => scrollY });
    renderNavbar({ path: '/' });
    const header = document.querySelector('header');
    expect(header).toHaveAttribute('data-nav-state', 'transparent');
    scrollY = 80;
    fireEvent.scroll(window);
    expect(header).toHaveAttribute('data-nav-state', 'transparent');
    scrollY = 81;
    fireEvent.scroll(window);
    expect(header).toHaveAttribute('data-nav-state', 'solid');
    if (previousDescriptor) Object.defineProperty(window, 'scrollY', previousDescriptor);
    else Reflect.deleteProperty(window, 'scrollY');
  });

  it('passes vitest-axe accessibility checks', async () => {
    const router = createMemoryRouter([{ path: '/', element: <main id="main-content"><Navbar isAuthenticated={false} cartCount={0} /></main>, handle: { hero: true } }]);
    const { container } = render(<RouterProvider router={router} />);
    const results = await axe(container);
    expect(results.violations).toEqual([]);
  });
});

describe('development current user stub', () => {
  it('returns null outside development and when no dev role is configured', () => {
    vi.stubEnv('DEV', false);
    vi.stubEnv('VITE_DEV_ROLE', 'admin');
    expect(renderHook(() => useCurrentUser()).result.current).toBeNull();
    vi.stubEnv('DEV', true);
    vi.stubEnv('VITE_DEV_ROLE', '');
    expect(renderHook(() => useCurrentUser()).result.current).toBeNull();
  });

  it.each(['customer', 'driver', 'admin'] as const)('returns a fake %s user in development', (role) => {
    vi.stubEnv('DEV', true);
    vi.stubEnv('VITE_DEV_ROLE', role);
    expect(renderHook(() => useCurrentUser()).result.current).toEqual({ id: `dev-${role}`, role });
  });
});
