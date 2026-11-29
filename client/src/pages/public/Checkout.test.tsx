import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { axe } from 'vitest-axe';
import { AuthProvider } from '../../lib/auth/AuthProvider';
import { RequireRole } from '../../routes/AuthGuards';
import { login, setAuthToken } from '../../lib/api';
import { cartStore } from '../../lib/cart';
import { mockDb, resetMockDb } from '../../mocks/db';
import { CheckoutPage } from './Checkout';

afterEach(() => {
  cleanup();
  setAuthToken(null);
  cartStore.clear();
  cartStore.setOwner(null);
});

beforeEach(() => {
  setAuthToken(null);
  cartStore.setOwner(null);
  cartStore.clear();
  resetMockDb();
});

describe('demo checkout', () => {
  it('creates a placed mock order with delivery details, clears the cart, and never asks for payment data', async () => {
    await login({ email: 'mariam@nileclinic.medwaste.test', password: 'DemoCustomer123!' });
    cartStore.setOwner(mockDb.users.find(({ email }) => email === 'mariam@nileclinic.medwaste.test')!.id);
    const product = mockDb.products.find(({ isActive, stock }) => isActive && stock > 0)!;
    cartStore.add(product.sku, 2);
    const orderCount = mockDb.orders.length;
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { retry: false } } });
    const user = userEvent.setup();
    const { container } = render(<QueryClientProvider client={queryClient}><MemoryRouter initialEntries={['/checkout']}>
      <AuthProvider><Routes>
        <Route path="/checkout" element={<CheckoutPage />} />
        <Route path="/checkout/plan" element={<RequireRole role="customer"><CheckoutPage /></RequireRole>} />
        <Route path="/app/orders/:id" element={<h1>Order created</h1>} />
      </Routes></AuthProvider>
    </MemoryRouter></QueryClientProvider>);

    expect(await screen.findByRole('heading', { name: 'Review your order' })).toBeInTheDocument();
    expect(await screen.findByLabelText(/Delivery address/)).toHaveValue('12 Tahrir Street, Dokki');
    expect(await screen.findByLabelText(/City/)).toHaveValue('Cairo');
    expect(screen.getByText('Demo checkout only. No payment method is connected and no money is charged.')).toBeInTheDocument();
    expect(screen.getByLabelText('Card number')).toBeInTheDocument();
    expect((await axe(container)).violations).toEqual([]);

    await user.type(screen.getByLabelText('Name on card'), 'Mariam Khaled');
    await user.type(screen.getByLabelText('Card number'), '4242424242424242');
    await user.type(screen.getByLabelText('Expiry (MM/YY)'), '12/35');
    await user.type(screen.getByLabelText('CVC'), '123');
    await user.click(screen.getByRole('button', { name: 'Place demo order' }));
    expect(await screen.findByRole('heading', { name: 'Order created' })).toBeInTheDocument();
    expect(mockDb.orders).toHaveLength(orderCount + 1);
    expect(mockDb.orders.at(-1)).toMatchObject({ status: 'placed', shippingAddress: '12 Tahrir Street, Dokki', city: 'Cairo' });
    expect(cartStore.getSnapshot()).toEqual([]);
  });

  it('lets a guest submit a product order with contact and delivery details without signing in', async () => {
    const product = mockDb.products.find(({ isActive, stock }) => isActive && stock > 0)!;
    cartStore.add(product.sku);
    const orderCount = mockDb.orders.length;
    const user = userEvent.setup();
    render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { retry: false } } })}><MemoryRouter initialEntries={['/checkout']}>
      <AuthProvider><Routes><Route path="/checkout" element={<CheckoutPage />} /></Routes></AuthProvider>
    </MemoryRouter></QueryClientProvider>);

    expect(await screen.findByRole('heading', { name: 'Review your order' })).toBeInTheDocument();
    await user.type(screen.getByRole('textbox', { name: 'Contact name' }), 'Mahmoud Hassan');
    await user.type(screen.getByRole('textbox', { name: 'Facility name' }), 'Cairo Medical Center');
    await user.type(screen.getByRole('textbox', { name: 'Email' }), 'mahmoud@clinic.test');
    await user.type(screen.getByRole('textbox', { name: 'Phone' }), '+201000000099');
    await user.type(screen.getByRole('textbox', { name: 'Delivery address' }), '15 Nile Street');
    await user.type(screen.getByRole('textbox', { name: 'City' }), 'Cairo');
    await user.type(screen.getByLabelText('Name on card'), 'Mahmoud Hassan');
    await user.type(screen.getByLabelText('Card number'), '4242424242424242');
    await user.type(screen.getByLabelText('Expiry (MM/YY)'), '12/35');
    await user.type(screen.getByLabelText('CVC'), '123');
    await user.click(screen.getByRole('button', { name: 'Place demo order' }));

    expect(await screen.findByRole('heading', { name: 'Your order has been placed' })).toBeInTheDocument();
    expect(mockDb.orders).toHaveLength(orderCount + 1);
    expect(mockDb.orders.at(-1)).toMatchObject({ customerId: null, guestContact: { name: 'Mahmoud Hassan', facility: 'Cairo Medical Center', email: 'mahmoud@clinic.test', phone: '+201000000099' }, shippingAddress: '15 Nile Street', city: 'Cairo' });
    expect(screen.getByText('Demo payment completed.')).toBeInTheDocument();
  });
});
