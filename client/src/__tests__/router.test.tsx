import { describe, expect, it } from 'vitest';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { render, screen } from '@testing-library/react';
import { router } from '../routes/router';
import { HomePage } from '../pages/public/Home';
import { RoutePlaceholder } from '../pages/public/RoutePlaceholder';

describe('router smoke', () => {
  it('renders the empty home section skeleton in order', () => {
    const memoryRouter = createMemoryRouter([{ path: '/', element: <main><HomePage /></main> }], { initialEntries: ['/'] });
    const { container } = render(<RouterProvider router={memoryRouter} />);
    expect(screen.getByRole('heading', { name: 'MedWaste home' })).toBeTruthy();
    expect(Array.from(container.querySelectorAll('main section')).map((section) => section.id)).toEqual([
      'top', 'packages', 'shop', 'waste-guide', 'partners', 'cta',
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
    const paths = router.routes[0]?.children?.map((route) => route.path);
    expect(paths).toEqual(expect.arrayContaining([
      '/packages', '/shop', '/waste-guide', '/waste-guide/:key', '/about', '/contact', '/login', '/register', '*',
    ]));
  });
});
