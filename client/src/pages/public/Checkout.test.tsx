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
import { mockDb } from '../../mocks/db';
import { CheckoutPage } from './Checkout';

afterEach(() => {
  cleanup();
  setAuthToken(null);
  cartStore.clear();
});

beforeEach(() => {
  setAuthToken(null);
  cartStore.clear();
});

describe('demo checkout', () => {
  it('creates a placed mock order with delivery details, clears the cart, and never asks for payment data', async () => {
    await login({ email: 'mariam@nileclinic.medwaste.test', password: 'DemoCustomer123!' });
    const product = mockDb.products.find(({ isActive, stock }) => isActive && stock > 0)!;
    cartStore.add(product.sku, 2);
    const orderCount = mockDb.orders.length;
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { retry: false } } });
    const user = userEvent.setup();
    const { container } = render(<QueryClientProvider client={queryClient}><MemoryRouter initialEntries={['/checkout']}>
      <AuthProvider><Routes>
        <Route path="/checkout" element={<RequireRole role="customer"><CheckoutPage /></RequireRole>} />
        <Route path="/app/orders/:id" element={<h1>Order created</h1>} />
      </Routes></AuthProvider>
    </MemoryRouter></QueryClientProvider>);

    expect(await screen.findByRole('heading', { name: 'Review your order' })).toBeInTheDocument();
    expect(await screen.findByLabelText(/Delivery address/)).toHaveValue('12 Tahrir Street, Dokki');
    expect(await screen.findByLabelText(/City/)).toHaveValue('Cairo');
    expect(screen.getByText('Demo checkout only. No payment method is connected and no money is charged.')).toBeInTheDocument();
    expect(screen.queryByLabelText(/card|payment details|card number/i)).not.toBeInTheDocument();
    expect((await axe(container)).violations).toEqual([]);

    await user.click(screen.getByRole('button', { name: 'Place demo order' }));
    expect(await screen.findByRole('heading', { name: 'Order created' })).toBeInTheDocument();
    expect(mockDb.orders).toHaveLength(orderCount + 1);
    expect(mockDb.orders.at(-1)).toMatchObject({ status: 'placed', shippingAddress: '12 Tahrir Street, Dokki', city: 'Cairo' });
    expect(cartStore.getSnapshot()).toEqual([]);
  });
});
