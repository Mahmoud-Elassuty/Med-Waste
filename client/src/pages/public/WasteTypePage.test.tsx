import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { axe } from 'vitest-axe';
import { cartStore } from '../../lib/cart';
import { WasteTypePage } from './WasteTypePage';

afterEach(() => {
  cleanup();
  cartStore.clear();
});

function renderPage(path = '/waste-guide/sharps') {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={queryClient}>
    <MemoryRouter initialEntries={[path]}>
      <Routes><Route path="/waste-guide/:key" element={<main><WasteTypePage /></main>} /></Routes>
    </MemoryRouter>
  </QueryClientProvider>);
}

describe('Waste Guide detail page', () => {
  it('renders the Sharps design content, user supplied image, handling steps, and supplies', async () => {
    const { container } = renderPage();
    expect(await screen.findByRole('heading', { level: 1, name: 'Sharps' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /02 of 06/ })).toBeInTheDocument();
    expect(container.querySelector('img[src="/waste-guide/sharps.jpg"]')).toBeInTheDocument();

    const goesHere = screen.getByRole('heading', { level: 2, name: 'Goes here' }).parentElement!;
    expect(within(goesHere).getByText('Needles and syringes')).toBeInTheDocument();
    expect(within(goesHere).getByText('Suture needles')).toBeInTheDocument();
    const neverHere = screen.getByRole('heading', { level: 2, name: 'Never here' }).parentElement!;
    expect(within(neverHere).getByText('Liquids or medicines')).toBeInTheDocument();
    expect(within(neverHere).getByText('Past the fill line')).toBeInTheDocument();

    expect(screen.getByRole('heading', { level: 2, name: 'Handle in 4 steps.' })).toBeInTheDocument();
    expect(screen.getByText('Seal at ¾ full')).toBeInTheDocument();
    expect(await screen.findByRole('heading', { level: 2, name: 'The right supplies.' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /All supplies/i })).toHaveAttribute('href', '/shop');
    expect(await screen.findByRole('img', { name: '5L Yellow Biohazard Sharps Container' })).toHaveAttribute('src', '/waste-guide/sharps.jpg');
    expect(screen.queryByRole('heading', { level: 3, name: 'Heavy-Duty Red Infectious Bags (50 pcs)' })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: 'Autoclave Biohazard Warning Labels (500 pcs)' })).toBeInTheDocument();
  });

  it('adds a related supply to the cart and has no axe violations', async () => {
    const { container } = renderPage();
    await screen.findByRole('heading', { level: 1, name: 'Sharps' });
    const productAdd = await screen.findByRole('button', { name: 'Add to cart: 5L Yellow Biohazard Sharps Container' });
    fireEvent.click(productAdd);
    expect(cartStore.count()).toBe(1);
    expect(await screen.findByText('Added')).toBeInTheDocument();
    expect((await axe(container)).violations).toEqual([]);
  });

  it('uses the selected waste stream for other detail links', async () => {
    const { container } = renderPage('/waste-guide/infectious');
    expect(await screen.findByRole('heading', { level: 1, name: 'Infectious' })).toBeInTheDocument();
    expect(container.querySelector('img[src="/waste-guide/infectious.jpg"]')).toBeInTheDocument();
    expect(screen.getByText('Blood-contaminated items')).toBeInTheDocument();
    expect(await screen.findByRole('heading', { level: 3, name: 'Heavy-Duty Red Infectious Bags (50 pcs)' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 3, name: '5L Yellow Biohazard Sharps Container' })).not.toBeInTheDocument();
  });

  it('uses General-specific handling steps and does not recommend unrelated products', async () => {
    renderPage('/waste-guide/general');
    expect(await screen.findByRole('heading', { level: 1, name: 'General' })).toBeInTheDocument();
    expect(screen.getByText('Sort non-clinical waste')).toBeInTheDocument();
    expect(screen.getByText('Keep separate from clinical waste')).toBeInTheDocument();
    expect(await screen.findByText('No related supplies are available yet')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Add to cart/ })).not.toBeInTheDocument();
  });
});
