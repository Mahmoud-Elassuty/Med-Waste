import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { axe } from 'vitest-axe';
import { http, HttpResponse } from 'msw';
import { ToastProvider } from '../../../../components/ui/Toast';
import { getAdminOverview, getProducts, login, setAuthToken } from '../../../../lib/api';
import { queryKeys } from '../../../../lib/queryKeys';
import { DEMO_ADMIN_EMAIL, DEMO_ADMIN_PASSWORD, DEMO_CUSTOMER_PASSWORD, mockDb } from '../../../../mocks/db';
import { resetMockApi } from '../../../../mocks/handlers';
import { server } from '../../../../mocks/server';
import { ProductDrawer } from './ProductDrawer';
import { ProductsPage } from './ProductsPage';
import { AdminOrdersPage } from './OrdersPage';
import { AdminOrderDetailPage } from './OrderDetailPage';
import { OrderDetailPage as CustomerOrderDetail } from '../../customer/OrdersPage';
import { ShopPage } from '../../../public/Shop';

beforeEach(() => { resetMockApi(); setAuthToken(null); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

function LocationProbe() {
  const location = useLocation();
  const navigate = useNavigate();
  return <><output data-testid="location">{`${location.pathname}${location.search}`}</output><button onClick={() => navigate('/shop')}>Public shop test link</button><button onClick={() => navigate('/app/orders/order-demo-3')}>Customer order test link</button></>;
}
async function renderShop(path = '/admin/shop', width = 1280) {
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
  await login({ email: DEMO_ADMIN_EMAIL, password: DEMO_ADMIN_PASSWORD });
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity, gcTime: Infinity } } });
  const view = render(<QueryClientProvider client={queryClient}><MemoryRouter initialEntries={[path]}><ToastProvider><LocationProbe /><main><h1>Shop</h1><Routes>
    <Route path="/admin/shop" element={<ProductsPage />} />
    <Route path="/admin/shop/orders" element={<AdminOrdersPage />} />
    <Route path="/admin/shop/orders/:id" element={<AdminOrderDetailPage />} />
    <Route path="/shop" element={<ShopPage />} />
    <Route path="/app/orders/:id" element={<CustomerOrderDetail />} />
  </Routes></main></ToastProvider></MemoryRouter></QueryClientProvider>);
  return { ...view, queryClient };
}
const productTable = () => within(screen.getByRole('table', { name: 'Products' }));
const orderTable = () => within(screen.getByRole('table', { name: 'Orders' }));
async function openEdit(name = mockDb.products[0]!.name) {
  await screen.findByRole('table', { name: 'Products' });
  await userEvent.click(productTable().getByRole('button', { name: `Edit ${name}` }));
  return within(await screen.findByRole('dialog', { name: 'Edit product' }));
}

describe('admin catalog UI', () => {
  it.each([360, 1280])('renders real catalog, stock states, tabs and axe at %ipx', async (width) => {
    const { container } = await renderShop('/admin/shop', width);
    await screen.findByRole('table', { name: 'Products' });
    expect(screen.getByRole('link', { name: 'Products 12' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Orders 6' })).not.toHaveAttribute('aria-current');
    expect(productTable().getByText('Out of stock')).toBeInTheDocument();
    expect(productTable().getAllByText('Low')).toHaveLength(2);
    expect((await axe(container)).violations).toEqual([]);
  });
  it('synchronizes filters, ignores bad URL params, shows Hidden and paginates', async () => {
    const user = userEvent.setup();
    await renderShop('/admin/shop?category=bad&stream=bad&visibility=no&filter=no&page=-1');
    await screen.findByRole('table', { name: 'Products' });
    expect(screen.getByTestId('location')).toHaveTextContent(/^\/admin\/shop$/);
    await user.click(screen.getByRole('button', { name: 'Next' }));
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('page=2'));
    expect(productTable().getAllByText('Hidden').length).toBeGreaterThan(0);
    await user.type(screen.getByLabelText('Search by product name or SKU'), 'MW-PPE');
    expect(screen.getByTestId('location')).toHaveTextContent('q=MW-PPE');
    expect(productTable().getByText('Nitrile Gloves (100)')).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText('Category'), 'bags');
    expect(screen.getByRole('heading', { name: 'No matching products' })).toBeInTheDocument();
    await user.click(screen.getAllByRole('button', { name: 'Clear' })[0]!);
    const overview = await getAdminOverview();
    const pill = screen.getByRole('button', { name: `Low stock (${overview.counts.lowStock})` });
    await user.click(pill);
    expect(pill).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('location')).toHaveTextContent('filter=low-stock');
    expect(productTable().getAllByRole('row')).toHaveLength(4);
    await user.selectOptions(screen.getByLabelText('Visibility'), 'hidden');
    expect(screen.getByRole('heading', { name: 'No matching products' })).toBeInTheDocument();
  });
  it('toggles visibility and invalidates an already cached public catalog', async () => {
    const user = userEvent.setup();
    const { queryClient } = await renderShop();
    await queryClient.prefetchQuery({ queryKey: queryKeys.public.products.catalog(), queryFn: () => getProducts() });
    await screen.findByRole('table', { name: 'Products' });
    const product = mockDb.products[0]!;
    await user.click(productTable().getByRole('switch', { name: `Visible on shop: ${product.name}` }));
    await waitFor(() => expect(mockDb.products[0]!.isActive).toBe(false));
    await waitFor(() => expect(queryClient.getQueryState(queryKeys.public.products.catalog())?.isInvalidated).toBe(true));
    await user.click(screen.getByRole('button', { name: 'Public shop test link' }));
    await screen.findAllByTestId('shop-product-card');
    await waitFor(() => expect(screen.queryByRole('heading', { name: product.name })).not.toBeInTheDocument());
  });
  it('adds a product with focused validation, duplicate SKU field error and keyboard close focus', async () => {
    const user = userEvent.setup();
    const { container } = await renderShop();
    await screen.findByRole('table', { name: 'Products' });
    const add = screen.getByRole('button', { name: 'Add product' });
    await user.click(add);
    let dialog = within(await screen.findByRole('dialog', { name: 'Add product' }));
    await user.click(dialog.getByRole('button', { name: 'Save product' }));
    await waitFor(() => expect(dialog.getByRole('alert')).toHaveFocus());
    expect(dialog.getByLabelText('Price (EGP)')).toHaveAttribute('aria-invalid', 'true');
    await user.type(dialog.getByLabelText('Product name'), 'Handling supplies');
    await user.type(dialog.getByLabelText('SKU'), mockDb.products[0]!.sku);
    await user.type(dialog.getByLabelText('Price (EGP)'), '150.25');
    await user.click(dialog.getByRole('checkbox', { name: 'General' }));
    await user.click(dialog.getByRole('button', { name: 'Save product' }));
    await waitFor(() => expect(dialog.getAllByText('This SKU is already in use.').length).toBeGreaterThan(0));
    await user.clear(dialog.getByLabelText('SKU')); await user.type(dialog.getByLabelText('SKU'), 'MW-NEW-99');
    expect((await axe(document.body)).violations).toEqual([]);
    await user.click(dialog.getByRole('button', { name: 'Save product' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(mockDb.products.find(({ sku }) => sku === 'MW-NEW-99')).toMatchObject({ pricePiasters: 15025, stock: 0, images: [] });
    await waitFor(() => expect(add).toHaveFocus());
    await user.click(add); dialog = within(await screen.findByRole('dialog'));
    await user.keyboard('{Escape}');
    await waitFor(() => expect(add).toHaveFocus());
    expect((await axe(container)).violations).toEqual([]);
  }, 15000);
  it('edits with shared validation, immutable SKU, unsaved warning and delete confirmation', async () => {
    const user = userEvent.setup();
    await renderShop();
    let dialog = await openEdit();
    expect(dialog.getByLabelText('SKU')).toHaveAttribute('readonly');
    await user.clear(dialog.getByLabelText('Price (EGP)'));
    await user.click(dialog.getByRole('button', { name: 'Save product' }));
    expect(dialog.getByLabelText('Price (EGP)')).toHaveAttribute('aria-invalid', 'true');
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    await user.keyboard('{Escape}');
    expect(confirm).toHaveBeenCalledWith('Discard your unsaved product changes?');
    expect(screen.getByRole('dialog', { name: 'Edit product' })).toBeInTheDocument();
    await user.type(dialog.getByLabelText('Price (EGP)'), '199');
    await user.click(dialog.getByRole('button', { name: 'Save product' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(mockDb.products[0]!.pricePiasters).toBe(19900);
    dialog = await openEdit();
    await user.click(dialog.getByRole('button', { name: 'Delete product' }));
    const deletion = within(await screen.findByRole('dialog', { name: /^Delete Sharps Container/ }));
    expect(deletion.getByText(/Past orders keep their records/)).toBeInTheDocument();
    expect((await axe(document.body)).violations).toEqual([]);
    await user.click(deletion.getByRole('button', { name: 'Delete product' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(mockDb.products.some(({ sku }) => sku === 'MW-DEMO-SHARP-001')).toBe(false);
  });
  it('validates upload MIME/size and saves a recommended-warning image without blocking', async () => {
    const user = userEvent.setup({ applyAccept: false });
    await renderShop();
    const dialog = await openEdit();
    const fileInput = dialog.getByLabelText('Product image', { selector: 'input' });
    await user.upload(fileInput, new File(['x'], 'bad.svg', { type: 'image/svg+xml' }));
    expect(dialog.getByText('Choose a WebP, PNG or JPEG image.')).toBeInTheDocument();
    await user.upload(fileInput, new File([new Uint8Array(500 * 1024 + 1)], 'large.png', { type: 'image/png' }));
    expect(dialog.getByText('The image must be 500 KB or smaller.')).toBeInTheDocument();
    const NativeImage = window.Image;
    vi.stubGlobal('Image', class { constructor() {
      const image = new NativeImage();
      Object.defineProperties(image, { naturalWidth: { value: 512 }, naturalHeight: { value: 512 }, src: { set() { setTimeout(() => image.dispatchEvent(new Event('load')), 0); } } });
      return image;
    } });
    await user.upload(fileInput, new File([new Uint8Array(121 * 1024)], 'supplies.webp', { type: 'image/webp' }));
    expect(await dialog.findByText(/You can still save this image/)).toBeInTheDocument();
    await user.click(dialog.getByRole('button', { name: 'Save product' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(mockDb.products[0]!.images[0]).toMatch(/^data:image\/webp;base64,/);
  });
  it('reports save failure inline and keeps the drawer open', async () => {
    await renderShop();
    const dialog = await openEdit();
    server.use(http.patch('/api/admin/products/:id', () => HttpResponse.json({ code: 'VALIDATION_ERROR', message: 'Failure' }, { status: 500 })));
    await userEvent.click(dialog.getByRole('button', { name: 'Save product' }));
    expect(await dialog.findByRole('alert')).toHaveTextContent('We could not save your changes.');
  });
});

describe('admin supply orders UI', () => {
  it.each([360, 1280])('renders placed tab count, all-time default and accessible table/cards at %ipx', async (width) => {
    const { container } = await renderShop('/admin/shop/orders', width);
    await screen.findByRole('table', { name: 'Orders' });
    expect(screen.getByRole('combobox', { name: 'Date filter' })).toHaveValue('all');
    expect(screen.getByRole('button', { name: 'Placed (6)' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('link', { name: 'Orders 6' })).toHaveAttribute('aria-current', 'page');
    expect(orderTable().getByRole('link', { name: /^ORD-\d{4}-0007/ })).toBeInTheDocument();
    expect((await axe(container)).violations).toEqual([]);
  });
  it('syncs order status/search/date/pagination filters, clears and ignores invalid values', async () => {
    const user = userEvent.setup();
    await renderShop('/admin/shop/orders?status=bad&range=bad&page=no');
    await screen.findByRole('table', { name: 'Orders' });
    await user.click(screen.getByRole('button', { name: 'All (17)' }));
    await user.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByTestId('location')).toHaveTextContent('page=2');
    await user.selectOptions(screen.getByRole('combobox', { name: 'Date filter' }), 'today');
    expect(screen.getByTestId('location')).toHaveTextContent('range=today');
    await user.type(screen.getByLabelText('Search by order number or facility'), 'NoSuchFacility');
    expect(screen.getByRole('heading', { name: 'No matching orders' })).toBeInTheDocument();
    await user.click(screen.getAllByRole('button', { name: 'Clear' })[0]!);
    expect(screen.getByTestId('location')).toHaveTextContent(/^\/admin\/shop\/orders$/);
  });
  it.each(['placed', 'confirmed', 'delivered', 'cancelled'] as const)('renders %s detail snapshots, action matrix and axe', async (status) => {
    const order = mockDb.orders.find((entry) => entry.status === status)!;
    const { container } = await renderShop(`/admin/shop/orders/${order.id}`, 360);
    expect(await screen.findByRole('heading', { name: order.number })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Confirm order' }) !== null).toBe(status === 'placed');
    expect(screen.queryByRole('button', { name: 'Mark as delivered' }) !== null).toBe(status === 'confirmed');
    expect(screen.queryByRole('button', { name: 'Cancel order' }) !== null).toBe(['placed', 'confirmed'].includes(status));
    expect(screen.getByRole('link', { name: 'View profile' })).toHaveAttribute('href', `/admin/customers/${order.customerId}`);
    expect((await axe(container)).violations).toEqual([]);
  });
  it.each([['order-demo-3', 'Confirm order', 'confirmed'], ['order-demo-2', 'Mark as delivered', 'delivered'], ['order-demo-3', 'Cancel order', 'cancelled']] as const)('runs %s / %s dialog, notes, invalidation and axe', async (id, action, status) => {
    const user = userEvent.setup();
    const { queryClient } = await renderShop(`/admin/shop/orders/${id}`);
    await screen.findByRole('heading', { name: mockDb.orders.find((order) => order.id === id)!.number });
    queryClient.setQueryData(queryKeys.me.orders, []);
    await user.click(screen.getByRole('button', { name: action }));
    const dialog = within(await screen.findByRole('dialog'));
    expect(dialog.getByText(/The customer will see this order/)).toBeInTheDocument();
    await user.type(dialog.getByLabelText('Note to customer (visible to them)'), 'Please collect from reception.');
    expect((await axe(document.body)).violations).toEqual([]);
    await user.click(dialog.getByRole('button', { name: action }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(mockDb.orders.find((order) => order.id === id)).toMatchObject({ status });
    expect(queryClient.getQueryState(queryKeys.me.orders)?.isInvalidated).toBe(true);
    expect(screen.getByRole('list', { name: 'Order timeline' })).toHaveTextContent('Please collect from reception.');
    if (status === 'confirmed') {
      await login({ email: 'mariam@nileclinic.medwaste.test', password: DEMO_CUSTOMER_PASSWORD });
      await user.click(screen.getByRole('button', { name: 'Customer order test link' }));
      await waitFor(() => expect(screen.getByRole('list', { name: 'Order timeline' })).toHaveTextContent('Confirmed'));
      expect(screen.getByRole('list', { name: 'Order timeline' })).toHaveTextContent('Please collect from reception.');
    }
  });
  it('shows inline invalid-transition error, restores dialog focus and supports nullable delivery address', async () => {
    const user = userEvent.setup();
    await renderShop('/admin/shop/orders/order-demo-7');
    await screen.findByRole('heading', { name: mockDb.orders[6]!.number });
    expect(screen.getByText('Please leave the supplies with reception.')).toBeInTheDocument();
    const customer = mockDb.customers.find(({ id }) => id === mockDb.orders[6]!.customerId)!;
    expect(screen.getByText(customer.address!, { exact: false })).toBeInTheDocument();
    const opener = screen.getByRole('button', { name: 'Confirm order' });
    await user.click(opener);
    server.use(http.post('/api/admin/orders/:id/confirm', () => HttpResponse.json({ code: 'INVALID_TRANSITION', message: 'Changed' }, { status: 409 })));
    const dialog = within(await screen.findByRole('dialog'));
    await user.click(dialog.getByRole('button', { name: 'Confirm order' }));
    expect(await dialog.findByRole('alert')).toHaveTextContent('This order has changed.');
    await user.keyboard('{Escape}');
    await waitFor(() => expect(opener).toHaveFocus());
  });
  it('handles unknown order ID', async () => {
    await renderShop('/admin/shop/orders/missing');
    expect(await screen.findByRole('heading', { name: 'Order not found' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to orders' })).toHaveAttribute('href', '/admin/shop/orders');
  });
  it.each(['loading', 'error'] as const)('supports forced %s detail state and axe', async (state) => {
    vi.stubEnv('DEV', true);
    const { container } = await renderShop(`/admin/shop/orders/order-demo-3?state=${state}`);
    if (state === 'loading') expect(await screen.findByRole('status', { name: 'Loading order details' })).toBeInTheDocument();
    else expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect((await axe(container)).violations).toEqual([]);
  });
});

describe('shop load/empty/no-results/error states', () => {
  for (const path of ['/admin/shop', '/admin/shop/orders']) for (const state of ['loading', 'empty', 'no-results', 'error']) {
    it(`${path}: ${state} at desktop and mobile`, async () => {
      vi.stubEnv('DEV', true);
      for (const width of [360, 1280]) {
        const { container, unmount } = await renderShop(`${path}?state=${state}`, width);
        if (state === 'loading') expect(await screen.findByRole('status', { name: /Loading (products|orders)/ })).toBeInTheDocument();
        if (state === 'empty') expect(await screen.findByRole('heading', { name: /No (products|orders) yet/ })).toBeInTheDocument();
        if (state === 'no-results') expect(await screen.findByRole('heading', { name: /No matching (products|orders)/ })).toBeInTheDocument();
        if (state === 'error') expect(await screen.findByRole('alert')).toHaveTextContent(/Unable to load (products|orders)/);
        expect((await axe(container)).violations).toEqual([]);
        unmount();
      }
    });
  }
  it('retries a real failed request', async () => {
    server.use(http.get('/api/admin/products', () => HttpResponse.json({ code: 'VALIDATION_ERROR', message: 'Try again' }, { status: 500 }), { once: true }));
    await renderShop();
    expect(await screen.findByRole('alert')).toHaveTextContent('Unable to load products');
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('table', { name: 'Products' })).toBeInTheDocument();
  });
});

// Keep the standalone drawer import exercised by a focused empty-image case.
it('allows an image-less product drawer with an accessible Browse action', async () => {
  const client = new QueryClient();
  render(<QueryClientProvider client={client}><MemoryRouter><ToastProvider><ProductDrawer onClose={() => undefined} /></ToastProvider></MemoryRouter></QueryClientProvider>);
  expect(screen.getByRole('button', { name: 'Browse' })).toBeInTheDocument();
  fireEvent.dragOver(screen.getByText('Drop image here or browse'));
  expect((await axe(document.body)).violations).toEqual([]);
});

it('shows the existing-image label when reopening a product with an in-memory image URL', () => {
  const client = new QueryClient();
  const product = { ...mockDb.products[0]!, images: ['data:image/webp;base64,AA=='] };
  render(<QueryClientProvider client={client}><MemoryRouter><ToastProvider><ProductDrawer product={product} onClose={() => undefined} /></ToastProvider></MemoryRouter></QueryClientProvider>);
  expect(screen.getByText('Current product image')).toBeInTheDocument();
  expect(screen.queryByText(/base64/)).not.toBeInTheDocument();
});
