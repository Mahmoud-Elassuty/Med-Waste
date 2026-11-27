import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { axe } from 'vitest-axe';
import { cartStore } from '../../lib/cart';
import { ProductDetailPage } from './ProductDetail';
import { ShopPage } from './Shop';

function createQueryClient() {
  return new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity, gcTime: Infinity } } });
}

function LocationProbe() {
  const location = useLocation();
  return <span data-testid="location-search">{`${location.pathname}${location.search}`}</span>;
}

function renderShop(path = '/shop') {
  const queryClient = createQueryClient();
  return {
    ...renderShopWithClient(path, queryClient),
    queryClient,
  };
}

function renderShopWithClient(path: string, queryClient: QueryClient) {
  return render(<QueryClientProvider client={queryClient}><MemoryRouter initialEntries={[path]}>
    <LocationProbe />
    <Routes>
      <Route path="/shop" element={<ShopPage />} />
      <Route path="/shop/:slug" element={<ProductDetailPage />} />
      <Route path="/checkout" element={<h1>Checkout page</h1>} />
    </Routes>
  </MemoryRouter></QueryClientProvider>);
}

async function loadProducts() {
  await screen.findAllByTestId('shop-product-card');
}

beforeEach(() => cartStore.clear());
afterEach(() => {
  cleanup();
  cartStore.clear();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('Shop page', () => {
  it('renders the page banner, computed category counts, all products, and accessible default state', async () => {
    const { container } = renderShop();
    await loadProducts();

    expect(screen.getByRole('heading', { level: 1, name: 'Safer handling, delivered.' })).toBeInTheDocument();
    expect(container.querySelector('img[src="/shop-banner.jpg"]')).toBeInTheDocument();
    expect(screen.getByText('Handling supplies · 11 items')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'All (11)' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Containers (5)' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Bags (3)' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Labels (1)' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Safety & Cleaning (2)' })).toBeInTheDocument();
    expect(screen.getAllByTestId('shop-product-card')).toHaveLength(11);
    expect(screen.queryByRole('heading', { name: 'Surface Cleaner, 5 L' })).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Starter kits' })).not.toBeInTheDocument();
    expect(screen.queryByText(/Colour codes and rules vary/i)).not.toBeInTheDocument();
    expect((await axe(container)).violations).toEqual([]);
  }, 15_000);

  it('syncs category, stream, and search with the URL and ignores invalid filter ids', async () => {
    const user = userEvent.setup();
    renderShop('/shop?category=unknown&stream=not-a-stream&q=sharps');
    await loadProducts();

    await waitFor(() => expect(screen.getByTestId('location-search')).toHaveTextContent('?q=sharps'));
    expect(screen.getByRole('searchbox', { name: 'Search supplies' })).toHaveValue('sharps');
    expect(screen.getAllByTestId('shop-product-card')).toHaveLength(2);
    await user.click(screen.getByRole('button', { name: 'Containers (2)' }));
    await waitFor(() => expect(screen.getByTestId('location-search')).toHaveTextContent('?category=containers&q=sharps'));
    await user.click(screen.getByRole('button', { name: 'Sharps' }));
    await waitFor(() => expect(screen.getByTestId('location-search')).toHaveTextContent('?category=containers&stream=sharps&q=sharps'));
    expect(screen.getAllByTestId('shop-product-card')).toHaveLength(2);

    await user.click(screen.getByRole('button', { name: 'Sharps' }));
    await waitFor(() => expect(screen.getByTestId('location-search')).not.toHaveTextContent('stream='));
  });

  it('searches product descriptions and clears an empty result', async () => {
    const user = userEvent.setup();
    renderShop();
    await loadProducts();
    const search = screen.getByRole('searchbox', { name: 'Search supplies' });
    await user.type(search, 'containment bags');
    expect(screen.getAllByTestId('shop-product-card')).toHaveLength(1);
    expect(screen.getByRole('heading', { name: 'Spill Response Kit' })).toBeInTheDocument();

    await user.clear(search);
    await user.type(search, 'no product has this phrase');
    expect(screen.getByText('No supplies match your filters')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(screen.getAllByTestId('shop-product-card')).toHaveLength(11);
  });

  it('opens full product details immediately when a product card is selected', async () => {
    const user = userEvent.setup();
    renderShop();
    await loadProducts();

    const card = screen.getAllByTestId('shop-product-card')[0]?.parentElement?.querySelector('[data-product-sku="MW-SHP-02"]');
    expect(card).not.toBeNull();
    const trigger = within(card as HTMLElement).getByRole('link', { name: 'View product details: Sharps Box, 2 L' });
    expect(trigger).toHaveAttribute('href', '/shop/sharps-box-2l');
    await user.click(trigger);
    expect(await screen.findByRole('heading', { level: 1, name: 'Sharps Box, 2 L' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('adds a product, adjusts its quantity, removes it at zero, and shares the cart count', async () => {
    const user = userEvent.setup();
    renderShop();
    await loadProducts();

    await user.click(screen.getByRole('button', { name: 'Add to cart: Sharps Box, 2 L' }));
    expect(screen.getByText('Added to cart: Sharps Box, 2 L.')).toBeInTheDocument();
    expect(cartStore.getSnapshot()).toEqual([{ productId: 'MW-SHP-02', qty: 1 }]);
    const dialog = await screen.findByRole('dialog', { name: 'Your supplies (1)' });
    await user.click(within(dialog).getByRole('button', { name: 'Increase quantity of Sharps Box, 2 L' }));
    expect(cartStore.getSnapshot()[0]?.qty).toBe(2);
    await user.click(within(dialog).getByRole('button', { name: 'Decrease quantity of Sharps Box, 2 L' }));
    expect(cartStore.getSnapshot()[0]?.qty).toBe(1);
    await user.click(within(dialog).getByRole('button', { name: 'Decrease quantity of Sharps Box, 2 L' }));
    expect(cartStore.getSnapshot()).toEqual([]);
    await user.click(within(dialog).getByRole('button', { name: 'Close cart' }));
    expect(screen.getByRole('button', { name: 'Add to cart: Sharps Box, 2 L' })).toBeInTheDocument();
  });

  it('opens the Radix cart drawer with live subtotal, suggestions, and keyboard dismissal', async () => {
    const user = userEvent.setup();
    const { container } = renderShop();
    await loadProducts();
    await user.click(screen.getByRole('button', { name: 'Add to cart: Sharps Box, 2 L' }));
    const dialog = await screen.findByRole('dialog', { name: 'Your supplies (1)' });
    expect(within(dialog).getAllByText('120.00 EGP').length).toBeGreaterThan(0);
    expect(within(dialog).getByRole('heading', { name: 'Complete your set' })).toBeInTheDocument();
    expect(within(dialog).getByText('Waste Stream Labels')).toBeInTheDocument();
    expect((await axe(container)).violations).toEqual([]);
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    await user.click(screen.getByRole('button', { name: 'Review cart (1)' }));
    const checkoutDialog = await screen.findByRole('dialog', { name: 'Your supplies (1)' });
    await user.click(within(checkoutDialog).getByRole('link', { name: 'Checkout' }));
    expect(await screen.findByRole('heading', { name: 'Checkout page' })).toBeInTheDocument();
    expect(screen.getByTestId('location-search')).toHaveTextContent('/checkout');
  });

  it('renders loading, empty, and error states only from development query overrides', async () => {
    const { unmount: unmountLoading } = renderShop('/shop?state=loading');
    expect(screen.getByRole('status', { name: 'Loading supplies' })).toHaveAttribute('aria-busy', 'true');
    unmountLoading();

    const { unmount: unmountEmpty } = renderShop('/shop?state=empty');
    expect(await screen.findByText('Supplies are not available yet')).toBeInTheDocument();
    unmountEmpty();

    const user = userEvent.setup();
    renderShop('/shop?state=error');
    expect(await screen.findByRole('alert')).toHaveTextContent('We could not load supplies.');
    await user.click(screen.getByRole('button', { name: 'Retry' }));
    await loadProducts();
    expect(screen.getAllByTestId('shop-product-card')).toHaveLength(11);
  });
});
