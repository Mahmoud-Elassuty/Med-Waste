import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, MemoryRouter, Route, RouterProvider, Routes, useLocation } from 'react-router-dom';
import { axe } from 'vitest-axe';
import { cartStore } from '../../lib/cart';
import { PublicLayout } from '../../layouts/PublicLayout';
import { ProductDetailPage } from './ProductDetail';
import { ShopPage } from './Shop';

function LocationProbe() {
  const location = useLocation();
  return <span data-testid="location-path">{location.pathname}</span>;
}

function renderDetail(path = '/shop/sharps-box-2l') {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity, gcTime: Infinity } } });
  return render(<QueryClientProvider client={queryClient}><MemoryRouter initialEntries={[path]}>
    <Routes>
      <Route path="/shop/:slug" element={<ProductDetailPage />} />
    </Routes>
  </MemoryRouter></QueryClientProvider>);
}

function renderShopWithLayout() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity, gcTime: Infinity } } });
  const router = createMemoryRouter([{
    element: <><LocationProbe /><PublicLayout /></>,
    children: [{ path: '/shop', element: <ShopPage /> }, { path: '/checkout', element: <h1>Checkout opened</h1> }],
  }], { initialEntries: ['/shop'] });
  return render(<QueryClientProvider client={queryClient}><RouterProvider router={router} /></QueryClientProvider>);
}

beforeEach(() => cartStore.clear());
afterEach(() => { cleanup(); cartStore.clear(); });

describe('product detail and shared cart', () => {
  it('renders catalog-backed details, stream links, related products, and accessible layout', async () => {
    const { container } = renderDetail();
    expect(await screen.findByRole('heading', { level: 1, name: 'Sharps Box, 2 L' })).toBeInTheDocument();
    expect(screen.getByText('Compact rigid container for needles, blades and other sharps.')).toBeInTheDocument();
    const suitableFor = screen.getByRole('region', { name: 'Suitable for' });
    expect(within(suitableFor).getByRole('link', { name: 'Sharps' })).toHaveAttribute('href', '/waste-guide/sharps');
    expect(screen.getByRole('heading', { name: 'Pairs well with' })).toBeInTheDocument();
    expect(screen.getAllByRole('listitem').length).toBeGreaterThan(2);
    expect((await axe(container)).violations).toEqual([]);
  });

  it('adds the selected quantity from product details', async () => {
    const user = userEvent.setup();
    renderDetail();
    await screen.findByRole('heading', { level: 1, name: 'Sharps Box, 2 L' });

    await user.click(screen.getByRole('button', { name: 'Increase quantity of Sharps Box, 2 L' }));
    await user.click(screen.getByRole('button', { name: 'Add to cart' }));
    expect(cartStore.getSnapshot()).toEqual([{ productId: 'MW-SHP-02', qty: 2 }]);
  });

  it('opens the shared cart drawer from the existing Navbar without navigating away', async () => {
    const user = userEvent.setup();
    renderShopWithLayout();
    await screen.findAllByTestId('shop-product-card');
    await user.click(screen.getByRole('button', { name: 'Add to cart: Sharps Box, 2 L' }));

    let drawer = await screen.findByRole('dialog', { name: /Your supplies/ });
    await user.click(within(drawer).getByRole('button', { name: 'Close cart' }));
    expect(screen.queryByRole('dialog', { name: /Your supplies/ })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Cart, 1' }));
    drawer = await screen.findByRole('dialog', { name: /Your supplies/ });
    const quantity = within(drawer).getByRole('group', { name: 'Sharps Box, 2 L quantity' });
    expect(quantity).toBeInTheDocument();
    expect(quantity.querySelector('output')).toHaveTextContent('1');
    expect(within(drawer).getByTestId('shop-cart-subtotal')).toHaveTextContent('120.00 EGP');
    expect(screen.getByTestId('location-path')).toHaveTextContent('/shop');
    await user.click(within(drawer).getByRole('button', { name: 'Increase quantity of Sharps Box, 2 L' }));
    expect(within(drawer).getByRole('group', { name: 'Sharps Box, 2 L quantity' }).querySelector('output')).toHaveTextContent('2');
    await user.click(within(drawer).getByRole('button', { name: 'Decrease quantity of Sharps Box, 2 L' }));
    expect(within(drawer).getByRole('link', { name: 'Checkout' })).toHaveAttribute('href', '/checkout');
  });

  it('shows a recoverable not-found state for an unknown slug', async () => {
    renderDetail('/shop/not-a-real-product');
    expect(await screen.findByRole('heading', { name: 'Product not found' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to shop' })).toHaveAttribute('href', '/shop');
  });
});
