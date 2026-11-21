import { describe, expect, it } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { render, screen } from '@testing-library/react';
import { router } from '../routes/router';
import { HomePage } from '../pages/public/Home';
import { RoutePlaceholder } from '../pages/public/RoutePlaceholder';

describe('router smoke', () => {
  it('renders the home hero and sections in order', async () => {
    const memoryRouter = createMemoryRouter([{ path: '/', element: <main><HomePage /></main> }], { initialEntries: ['/'] });
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const { container } = render(<QueryClientProvider client={queryClient}><RouterProvider router={memoryRouter} /></QueryClientProvider>);
    expect(screen.getByRole('heading', { level: 1, name: 'MedWaste' })).toBeTruthy();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    await screen.findByRole('heading', { level: 2, name: 'Know your waste. Handle it safely.' }, { timeout: 5000 });
    expect(Array.from(container.querySelectorAll('main section')).map((section) => section.id)).toEqual([
      'top', 'packages', 'shop', 'waste-guide', 'cta',
    ]);
  });

  it('renders a placeholder route with a title and later-phase message', () => {
    const memoryRouter = createMemoryRouter([{
      path: '/packages',
      element: <RoutePlaceholder />,
      handle: { titleKey: 'navPackages' },
    }], { initialEntries: ['/packages'] });
    render(<RouterProvider router={memoryRouter} />);
    expect(screen.getByRole('heading', { name: 'Packages' })).toBeTruthy();
    expect(screen.getByText('Coming in a later phase')).toBeTruthy();
  });

  it('registers every requested public placeholder path and a catch-all', () => {
    const children = router.routes[0]?.children;
    const paths = children?.map((route) => route.path);
    expect(paths).toEqual(expect.arrayContaining([
      '/packages', '/shop', '/waste-guide', '/waste-guide/:key', '/about', '/contact', '/login', '/register', '*',
    ]));
    expect(children?.find((route) => route.path === '/')?.handle).toEqual({ hero: true });
  });
});
