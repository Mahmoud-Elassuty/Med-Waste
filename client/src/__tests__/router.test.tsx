import { describe, expect, it } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import { afterEach } from 'vitest';
import { router } from '../routes/router';
import { HomePage, HomeSectionFallback } from '../pages/public/Home';
import { PublicLayout } from '../layouts/PublicLayout';

afterEach(cleanup);

describe('router smoke', () => {
  it('renders the home hero and sections in order', async () => {
    const memoryRouter = createMemoryRouter([{ path: '/', element: <main><HomePage /></main> }], { initialEntries: ['/'] });
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const { container } = render(<QueryClientProvider client={queryClient}><RouterProvider router={memoryRouter} /></QueryClientProvider>);
    expect(screen.getByRole('heading', { level: 1, name: 'MedWaste' })).toBeTruthy();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    await screen.findByRole('heading', { level: 2, name: 'Know your waste. Handle it safely.' }, { timeout: 5000 });
    await screen.findByRole('heading', { level: 2, name: 'Ready to manage your medical waste safely?' }, { timeout: 5000 });
    expect(Array.from(container.querySelectorAll('main section')).map((section) => section.id)).toEqual([
      'top', 'packages', 'shop', 'waste-guide', 'cta',
    ]);
  });

  it('reserves section space while lazy sections load', () => {
    render(<HomeSectionFallback id="packages" label="Loading subscription plans" size="packages" />);
    const placeholder = screen.getByTestId('home-packages-fallback');
    expect(placeholder).toHaveAttribute('aria-busy', 'true');
    expect(placeholder).toHaveAttribute('data-reserves-space', 'true');
    expect(placeholder.className).toContain('min-h-[1720px]');
    expect(placeholder.className).toContain('lg:min-h-[680px]');
  });

  it('passes page-level axe and exposes SEO metadata on Home', async () => {
    const memoryRouter = createMemoryRouter([{
      path: '/',
      element: <PublicLayout />,
      children: [{ index: true, element: <HomePage /> }],
    }], { initialEntries: ['/'] });
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const { container } = render(<QueryClientProvider client={queryClient}><RouterProvider router={memoryRouter} /></QueryClientProvider>);

    await screen.findByRole('heading', { level: 2, name: 'Ready to manage your medical waste safely?' }, { timeout: 5000 });
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(container.querySelector('header')).toBeInTheDocument();
    expect(container.querySelector('main')).toBeInTheDocument();
    expect(container.querySelector('footer')).toBeInTheDocument();
    const headingLevels = Array.from(container.querySelectorAll('main h1, main h2, main h3, main h4, main h5, main h6')).map((heading) => Number(heading.tagName.slice(1)));
    expect(headingLevels[0]).toBe(1);
    expect(headingLevels.every((level, index) => index === 0 || level <= (headingLevels[index - 1] ?? level) + 1)).toBe(true);
    expect(document.title).toBe('MedWaste | From pickup to proof.');
    expect(document.querySelector('link[rel="canonical"]')).toHaveAttribute('href', new URL('/', window.location.origin).href);
    expect(document.querySelector('meta[name="theme-color"]')).toHaveAttribute('content', '#0A1F26');
    expect(document.querySelector('link[rel="icon"]')).toHaveAttribute('href', '/logo-new.png');
    expect(document.querySelector('meta[property="og:title"]')).toHaveAttribute('content', 'MedWaste | From pickup to proof.');
    expect(document.querySelector('meta[property="og:image"]')).toHaveAttribute('content', new URL('/media/medwaste-social-cover-v1.jpg', window.location.origin).href);
    expect(document.querySelector('meta[name="twitter:image"]')).toHaveAttribute('content', new URL('/media/medwaste-social-cover-v1.jpg', window.location.origin).href);
    expect(document.querySelector('meta[name="twitter:card"]')).toHaveAttribute('content', 'summary_large_image');
    expect(document.querySelector('script[type="application/ld+json"]')).not.toBeInTheDocument();
    expect((await axe(container)).violations).toEqual([]);
  }, 15_000);

  it('allows keyboard users to skip navigation and focus the main content', async () => {
    const memoryRouter = createMemoryRouter([{
      path: '/',
      element: <PublicLayout />,
      children: [{ index: true, element: <HomePage /> }],
    }], { initialEntries: ['/'] });
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={queryClient}><RouterProvider router={memoryRouter} /></QueryClientProvider>);
    const user = userEvent.setup();

    await user.tab();
    expect(screen.getByRole('link', { name: 'Skip to content' })).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(document.getElementById('main-content')).toHaveFocus();
  });

  it('renders the data-driven Packages page instead of a placeholder route', async () => {
    const memoryRouter = createMemoryRouter(router.routes, { initialEntries: ['/packages'] });
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={queryClient}><RouterProvider router={memoryRouter} /></QueryClientProvider>);
    expect(await screen.findByRole('heading', { level: 1, name: 'Choose the plan that fits your facility.' })).toBeInTheDocument();
    expect(await screen.findAllByTestId('package-plan-card')).toHaveLength(3);
    expect(screen.queryByText('Coming in a later phase')).not.toBeInTheDocument();
  });

  it('registers every requested public placeholder path and a catch-all', () => {
    const topLevelRoutes = router.routes[0]?.children ?? [];
    const publicRoute = topLevelRoutes.find((route) => route.children?.some((child) => child.path === '/'));
    const children = publicRoute?.children;
    const paths = children?.map((route) => route.path);
    expect(paths).toEqual(expect.arrayContaining([
      '/packages', '/shop', '/waste-guide', '/waste-guide/:key', '/about', '/contact', '/login', '/register',
      '/terms', '/privacy', '/medical-waste-policy', '/verify', '*',
    ]));
    expect(children?.find((route) => route.path === '/')?.handle).toEqual({ hero: true });
  });

  it('routes customer pickup lists, requests, and details through explicit child paths', () => {
    const topLevelRoutes = router.routes[0]?.children ?? [];
    const customerRoute = topLevelRoutes.find((route) => route.path === '/app');
    const childPaths = customerRoute?.children?.map((route) => route.path);
    expect(childPaths).toEqual(expect.arrayContaining(['pickups', 'pickups/new', 'pickups/:pickupId']));
    expect(childPaths!.indexOf('pickups/new')).toBeLessThan(childPaths!.indexOf('pickups/:pickupId'));
  });

  it('routes customer orders and settings through explicit dashboard pages', () => {
    const customerRoute = (router.routes[0]?.children ?? []).find((route) => route.path === '/app');
    const childPaths = customerRoute?.children?.map((route) => route.path);
    expect(childPaths).toEqual(expect.arrayContaining(['orders', 'orders/:id', 'settings']));
  });
});
