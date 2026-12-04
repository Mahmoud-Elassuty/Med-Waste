import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { ToastProvider } from '../components/ui/Toast';
import { login, setAuthToken } from '../lib/api';
import { DEMO_ADMIN_EMAIL, DEMO_ADMIN_PASSWORD, DEMO_CUSTOMER_PASSWORD, mockDb } from '../mocks/db';
import { resetMockApi } from '../mocks/handlers';
import { products } from '../content/products';
import { wasteTypes } from '../content/wasteTypes';
import { router } from './router';

interface RouteNode { path?: string; index?: boolean; children?: RouteNode[] }

function registeredPaths(routes: RouteNode[], parent = ''): string[] {
  return routes.flatMap((route) => {
    const current = route.index ? parent : route.path
      ? route.path.startsWith('/') ? route.path : `${parent.replace(/\/$/, '')}/${route.path}`
      : parent;
    const own = route.path && !route.path.includes('*') ? [current] : route.index ? [current || '/'] : [];
    return [...own, ...registeredPaths(route.children ?? [], current)];
  });
}

function concretePath(pattern: string): string {
  const activeUser = mockDb.users.find(({ email }) => email === 'mariam@nileclinic.medwaste.test');
  const ownOrder = mockDb.orders.find(({ customerId }) => customerId === activeUser?.customerId) ?? mockDb.orders[0];
  const ownPickup = mockDb.pickups.find(({ customerId }) => customerId === activeUser?.customerId) ?? mockDb.pickups[0];
  const replacements: Record<string, string> = {
    slug: products[0]!.slug,
    key: wasteTypes[0]!.key,
    code: mockDb.manifests[0]?.verifyCode ?? 'MW-VERIFY-DEMO-000001',
  };
  if (pattern.startsWith('/app/orders/')) replacements.id = ownOrder!.id;
  else if (pattern.startsWith('/admin/shop/orders/')) replacements.id = mockDb.orders[0]!.id;
  else if (pattern.startsWith('/admin/customers/')) replacements.id = mockDb.customers[0]!.id;
  else if (pattern.startsWith('/admin/pickups/')) replacements.pickupId = mockDb.pickups[0]!.id;
  if (pattern.startsWith('/admin/pickups/manifests/')) replacements.number = mockDb.manifests[0]!.manifestNumber;
  if (pattern.startsWith('/app/pickups/')) replacements.pickupId = ownPickup!.id;
  return pattern.replace(/:([A-Za-z][A-Za-z0-9_]*)/g, (_match, name: string) => replacements[name] ?? 'seeded-route-id');
}

async function expectRouteToRender(path: string) {
  const memoryRouter = createMemoryRouter(router.routes, { initialEntries: [path] });
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  const view = render(<QueryClientProvider client={queryClient}><ToastProvider><RouterProvider router={memoryRouter} /></ToastProvider></QueryClientProvider>);
  await waitFor(() => expect(screen.queryAllByRole('heading', { level: 1 }).length, `Expected one h1 at ${path}`).toBe(1), { timeout: 12_000 });
  await waitFor(() => expect(queryClient.isFetching(), `Pending route data at ${path}`).toBe(0), { timeout: 12_000 });
  expect(screen.queryByRole('alert'), `Route rendered an error state at ${path}`).not.toBeInTheDocument();
  return { ...view, memoryRouter, queryClient };
}

function disposeRoute(view: Awaited<ReturnType<typeof expectRouteToRender>>) {
  view.unmount();
  view.memoryRouter.dispose();
  view.queryClient.clear();
}

const appRouteTree = router.routes[0] as unknown as RouteNode;
const routePatterns = [...new Set(registeredPaths([appRouteTree]))].filter((path) => path.startsWith('/'));
// The Google finish route needs OAuth callback parameters and correctly shows an error without them.
const publicPaths = routePatterns.filter((path) => !path.startsWith('/app') && !path.startsWith('/admin') && !['/checkout', '/auth/google/finish'].includes(path));
// These two legacy aliases intentionally redirect to the current customer paths.
// Keep route rendering focused on pages; the static route/link guard covers the aliases.
const customerPaths = routePatterns.filter((path) => path.startsWith('/app') && !['/app/dashboard', '/app/billing'].includes(path));
const adminPaths = routePatterns.filter((path) => path.startsWith('/admin') && path !== '/admin');

describe('registered route smoke', () => {
  beforeEach(() => { resetMockApi(); setAuthToken(null); });
  afterEach(() => { cleanup(); setAuthToken(null); vi.restoreAllMocks(); });

  it('renders every public route with one h1 and no console errors', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    for (const pattern of [...publicPaths, '/not-a-registered-route']) {
      const view = await expectRouteToRender(concretePath(pattern));
      disposeRoute(view);
    }
    expect(consoleError.mock.calls, 'Unexpected console errors while rendering public routes').toEqual([]);
  }, 90_000);

  it('renders every customer route with seeded data, one h1, and no console errors', async () => {
    await login({ email: 'mariam@nileclinic.medwaste.test', password: DEMO_CUSTOMER_PASSWORD });
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    for (const pattern of [...customerPaths, '/checkout']) {
      const view = await expectRouteToRender(concretePath(pattern));
      disposeRoute(view);
    }
    expect(consoleError.mock.calls, 'Unexpected console errors while rendering customer routes').toEqual([]);
  }, 120_000);

  it('renders every admin route with seeded dynamic IDs, one h1, and no console errors', async () => {
    await login({ email: DEMO_ADMIN_EMAIL, password: DEMO_ADMIN_PASSWORD });
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    for (const pattern of adminPaths) {
      const view = await expectRouteToRender(concretePath(pattern));
      disposeRoute(view);
    }
    expect(consoleError.mock.calls, 'Unexpected console errors while rendering admin routes').toEqual([]);
  }, 120_000);
});
