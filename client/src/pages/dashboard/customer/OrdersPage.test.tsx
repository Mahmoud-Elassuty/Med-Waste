import { afterEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { axe } from 'vitest-axe';
import { ToastProvider } from '../../../components/ui/Toast';
import { AuthProvider } from '../../../lib/auth/AuthProvider';
import { login } from '../../../lib/api';
import { formatMoneyPiasters } from '@medwaste/shared';
import { DEMO_CUSTOMER_PASSWORD, mockDb } from '../../../mocks/db';
import { OrderDetailPage, OrdersPage } from './OrdersPage';

afterEach(() => { cleanup(); vi.unstubAllEnvs(); });

function createQueryClient() {
  return new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity, gcTime: Infinity } } });
}

async function renderOrders({ query = '', width = 1280, path = '/app/orders' }: { query?: string; width?: number; path?: string } = {}) {
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
  await login({ email: 'mariam@nileclinic.medwaste.test', password: DEMO_CUSTOMER_PASSWORD });
  const client = createQueryClient();
  const result = render(<MemoryRouter initialEntries={[`${path}${query}`]}><QueryClientProvider client={client}><ToastProvider><AuthProvider>
    <header><h1 className="sr-only">Orders</h1></header><main><Routes>
      <Route path="/app/orders" element={<OrdersPage />} />
      <Route path="/app/orders/:id" element={<OrderDetailPage />} />
    </Routes></main>
  </AuthProvider></ToastProvider></QueryClientProvider></MemoryRouter>);
  return { ...result, client };
}

function addOrders(count: number) {
  const source = mockDb.orders.find(({ customerId }) => customerId === mockDb.customers[0]?.id)!;
  const now = new Date();
  for (let index = 0; index < count; index += 1) {
    const id = `order-test-${index + 1}`;
    const createdAt = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), Math.min(28, index + 2), 12)).toISOString();
    mockDb.orders.push({
      ...structuredClone(source), id,
      number: `ORD-${now.getUTCFullYear()}-${String(index + 20).padStart(4, '0')}`,
      code: `OR-${now.getUTCFullYear()}-${String(index + 20).padStart(6, '0')}`,
      status: 'placed',
      statusHistory: [{ ...source.statusHistory[0]!, id: `${id}-history`, orderId: id, timestamp: createdAt }],
      createdAt, updatedAt: createdAt,
    });
  }
}

describe('customer Orders pages', () => {
  it('renders computed stats, item summaries, catalog snapshot names, EGP totals, and status pills', async () => {
    const source = mockDb.orders.find(({ id }) => id === 'order-demo-1')!;
    const product = mockDb.products[1]!;
    source.items.push({ id: 'order-demo-1-item-extra', productId: product.id, sku: product.sku, name: product.name, unitPricePiasters: product.pricePiasters, quantity: 1 });
    source.totalPiasters += product.pricePiasters;
    const thirdProduct = mockDb.products[2]!;
    source.items.push({ id: 'order-demo-1-item-third', productId: thirdProduct.id, sku: thirdProduct.sku, name: thirdProduct.name, unitPricePiasters: thirdProduct.pricePiasters, quantity: 1 });
    source.totalPiasters += thirdProduct.pricePiasters;
    const sourceOrder = mockDb.orders.find(({ id }) => id === 'order-demo-3')!;
    for (const [suffix, status] of [['confirmed', 'confirmed'], ['cancelled', 'cancelled']] as const) {
      const createdAt = new Date().toISOString();
      const order = structuredClone(sourceOrder);
      order.id = `order-demo-${suffix}`;
      order.number = `ORD-${new Date().getUTCFullYear()}-${suffix === 'confirmed' ? '9001' : '9002'}`;
      order.code = `OR-${new Date().getUTCFullYear()}-${suffix === 'confirmed' ? '009001' : '009002'}`;
      order.status = status;
      order.createdAt = createdAt;
      order.updatedAt = createdAt;
      order.statusHistory = [
        { ...sourceOrder.statusHistory[0]!, id: `${order.id}-placed`, orderId: order.id },
        { id: `${order.id}-${status}`, orderId: order.id, from: 'placed', to: status, actor: { id: 'admin-demo', role: 'admin' }, actorName: 'MedWaste Admin', note: null, timestamp: createdAt },
      ];
      mockDb.orders.push(order);
    }
    const user = userEvent.setup();
    const { container } = await renderOrders();

    expect(await screen.findByText('Open orders')).toBeInTheDocument();
    expect(screen.getByText('Supplies ordered from the shop.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Order supplies' })).toHaveAttribute('href', '/shop');
    expect(screen.getByText('Open orders')).toBeInTheDocument();
    expect(screen.getByText('2', { selector: 'p' })).toBeInTheDocument();
    expect(screen.getByText('Last delivered')).toBeInTheDocument();
    expect(screen.getByText('Ordered this month')).toBeInTheDocument();
    const table = screen.getByRole('table', { name: 'Your supply orders' });
    expect(within(table).getByText(mockDb.products[0]!.name)).toBeInTheDocument();
    expect(within(table).getByText(product.name)).toBeInTheDocument();
    expect(within(table).getByText('+1 more')).toBeInTheDocument();
    expect(screen.getAllByText('Placed').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Confirmed').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Delivered').length).toBeGreaterThan(0);
    expect(screen.queryByText(/invoice|paid/i)).not.toBeInTheDocument();
    expect((await axe(container)).violations).toEqual([]);
    await user.click(screen.getAllByRole('link', { name: /Open order details for/ })[0]!);
    expect(await screen.findByRole('heading', { level: 2, name: 'Items ordered' })).toBeInTheDocument();
  });

  it('shows the order detail snapshot, line totals, delivery fallback, status history, and no cancellation action', async () => {
    const source = mockDb.orders.find(({ id }) => id === 'order-demo-1')!;
    source.shippingAddress = null as unknown as string;
    source.city = null as unknown as string;
    const { container } = await renderOrders({ path: '/app/orders/order-demo-1' });

    expect(await screen.findByRole('heading', { level: 2, name: 'Items ordered' })).toBeInTheDocument();
    expect(screen.getByText(source.number)).toBeInTheDocument();
    expect(screen.getByText(mockDb.products[0]!.name)).toBeInTheDocument();
    const expectedLineTotal = formatMoneyPiasters(source.items[0]!.unitPricePiasters * source.items[0]!.quantity);
    expect(screen.getByText((_, element) => element?.tagName === 'P' && element.textContent === expectedLineTotal)).toBeInTheDocument();
    expect(screen.getByText('Total')).toBeInTheDocument();
    expect(screen.getByText((_, element) => element?.tagName === 'ADDRESS' && Boolean(element.textContent?.includes('12 Tahrir Street, Dokki')))).toBeInTheDocument();
    const timeline = screen.getByRole('list', { name: 'Order timeline' });
    expect(within(timeline).getAllByText('Placed').length).toBeGreaterThan(0);
    expect(within(timeline).getAllByText('Confirmed').length).toBeGreaterThan(0);
    expect(within(timeline).getAllByText('Delivered').length).toBeGreaterThan(0);
    expect(screen.getByRole('link', { name: 'Back to orders' })).toHaveAttribute('href', '/app/orders');
    expect(screen.queryByRole('button', { name: /cancel order|reorder/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/invoice|paid/i)).not.toBeInTheDocument();
    expect((await axe(container)).violations).toEqual([]);
  });

  it('places Cancelled as a distinct timeline history event', async () => {
    const source = mockDb.orders.find(({ id }) => id === 'order-demo-3')!;
    source.status = 'cancelled';
    source.updatedAt = new Date().toISOString();
    source.statusHistory.push({ id: 'order-demo-3-cancelled', orderId: source.id, from: 'placed', to: 'cancelled', actor: { id: 'admin-demo', role: 'admin' }, actorName: 'MedWaste Admin', note: null, timestamp: source.updatedAt });
    await renderOrders({ path: `/app/orders/${source.id}` });
    const timeline = await screen.findByRole('list', { name: 'Order timeline' });
    expect(within(timeline).getAllByText('Placed').length).toBeGreaterThan(0);
    expect(within(timeline).getAllByText('Cancelled').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Cancelled', { selector: 'span' }).length).toBeGreaterThan(0);
  });

  it('paginates newest first with eight orders per page', async () => {
    addOrders(9);
    const user = userEvent.setup();
    await renderOrders();
    expect(await screen.findByText('Showing 1–8 of 11')).toBeInTheDocument();
    expect(screen.getAllByText('ORD-2026-0028').length).toBeGreaterThan(0);
    expect(screen.queryByText('ORD-2026-0020')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Next' }));
    expect(await screen.findByText('Showing 9–11 of 11')).toBeInTheDocument();
    expect(screen.getAllByText('ORD-2026-0020').length).toBeGreaterThan(0);
  });

  it('shows the NotFound state for an unknown order id', async () => {
    await renderOrders({ path: '/app/orders/missing-order' });
    expect(await screen.findByRole('heading', { level: 2, name: 'Order not found' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to orders' })).toHaveAttribute('href', '/app/orders');
  });

  it('renders accessible empty, loading, and error states at desktop and mobile widths', async () => {
    vi.stubEnv('DEV', true);
    for (const width of [360, 1280]) {
      const loading = await renderOrders({ query: '?state=loading', width });
      expect(screen.getByRole('status', { name: 'Loading your orders' })).toBeInTheDocument();
      expect((await axe(loading.container)).violations).toEqual([]);
      loading.unmount();

      const empty = await renderOrders({ query: '?state=empty', width });
      expect(await screen.findByRole('heading', { level: 2, name: 'No supply orders yet' })).toBeInTheDocument();
      expect((await axe(empty.container)).violations).toEqual([]);
      empty.unmount();

      const error = await renderOrders({ query: '?state=error', width });
      expect(await screen.findByRole('alert')).toHaveTextContent('We could not load your orders');
      expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
      expect((await axe(error.container)).violations).toEqual([]);
      error.unmount();
    }
  });

  it.each([360, 1280])('keeps forced order-detail loading, empty, and error states accessible at %ipx', async (width) => {
    vi.stubEnv('DEV', true);
    const loading = await renderOrders({ path: '/app/orders/missing-order', query: '?state=loading', width });
    expect(screen.getByRole('status', { name: 'Loading order details' })).toBeInTheDocument();
    expect((await axe(loading.container)).violations).toEqual([]);
    loading.unmount();

    const empty = await renderOrders({ path: '/app/orders/missing-order', query: '?state=empty', width });
    expect(await screen.findByRole('heading', { level: 2, name: 'Order not found' })).toBeInTheDocument();
    expect((await axe(empty.container)).violations).toEqual([]);
    empty.unmount();

    const error = await renderOrders({ path: '/app/orders/order-demo-1', query: '?state=error', width });
    expect(await screen.findByRole('alert')).toHaveTextContent('We could not load this order');
    expect((await axe(error.container)).violations).toEqual([]);
  });

  it.each([360, 390, 768, 1024, 1280, 1536])('keeps the Orders list operable at %ipx and axe clean', async (width) => {
    const { container } = await renderOrders({ width });
    expect(await screen.findByText('Open orders')).toBeInTheDocument();
    expect(screen.getByRole('table', { name: 'Your supply orders' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Order supplies' })).toHaveAttribute('href', '/shop');
    expect((await axe(container)).violations).toEqual([]);
  });

  it('keeps order details accessible at mobile width', async () => {
    const { container } = await renderOrders({ path: '/app/orders/order-demo-1', width: 360 });
    expect(await screen.findByRole('heading', { level: 2, name: 'Items ordered' })).toBeInTheDocument();
    expect((await axe(container)).violations).toEqual([]);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(360);
  });
});
