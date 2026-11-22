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
    expect(within(goesHere).getByText('Needles and syringes with attached needles')).toBeInTheDocument();
    expect(within(goesHere).getByText('Broken glass ampoules, vials and slides')).toBeInTheDocument();
    const neverHere = screen.getByRole('heading', { level: 2, name: 'Never here' }).parentElement!;
    expect(within(neverHere).getByText('Liquids and chemical waste')).toBeInTheDocument();
    expect(within(neverHere).getByText('Anything that stops the lid from closing securely')).toBeInTheDocument();

    expect(screen.getByRole('heading', { level: 2, name: 'Handle in 4 steps.' })).toBeInTheDocument();
    expect(screen.getByText('Seal at ¾ full')).toBeInTheDocument();
    expect(await screen.findByRole('heading', { level: 2, name: 'The right supplies.' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /All supplies/i })).toHaveAttribute('href', '/shop');
    expect(await screen.findByRole('img', { name: 'Sharps Container, 5 L' })).toHaveAttribute('src', '/products/unnamed (2).jpg');
    expect(screen.queryByRole('heading', { level: 3, name: 'Infectious Waste Bags' })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: 'Waste Stream Labels' })).toBeInTheDocument();
    expect(screen.getByText('Container:')).toBeInTheDocument();
    expect(screen.getByText(/Rigid, puncture-resistant, leak-proof container/)).toBeInTheDocument();
    expect(container.querySelector('[data-testid="waste-container-illustration"] p')).toBeNull();
  });

  it('adds a related supply to the cart and has no axe violations', async () => {
    const { container } = renderPage();
    await screen.findByRole('heading', { level: 1, name: 'Sharps' });
    const productAdd = await screen.findByRole('button', { name: 'Add to cart: Sharps Container, 5 L' });
    fireEvent.click(productAdd);
    expect(cartStore.count()).toBe(1);
    expect(await screen.findByText('Added')).toBeInTheDocument();
    expect((await axe(container)).violations).toEqual([]);
  });

  it('uses the selected waste stream for other detail links', async () => {
    const { container } = renderPage('/waste-guide/infectious');
    expect(await screen.findByRole('heading', { level: 1, name: 'Infectious' })).toBeInTheDocument();
    expect(container.querySelector('img[src="/waste-guide/infectious.jpg"]')).toBeInTheDocument();
    expect(screen.getByText('Dressings, gauze and swabs soiled with blood or body fluids')).toBeInTheDocument();
    expect(await screen.findByRole('heading', { level: 3, name: 'Infectious Waste Bags' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 3, name: 'Sharps Container, 5 L' })).not.toBeInTheDocument();
  });

  it('uses General-specific guidance and supplies instead of the empty state', async () => {
    renderPage('/waste-guide/general');
    expect(await screen.findByRole('heading', { level: 1, name: 'General' })).toBeInTheDocument();
    expect(screen.getByText('Sort non-clinical waste')).toBeInTheDocument();
    expect(screen.getByText('Keep separate from clinical waste')).toBeInTheDocument();
    expect(await screen.findByRole('heading', { level: 3, name: 'General Waste Bags' })).toBeInTheDocument();
    expect(screen.queryByText('No related supplies are available yet')).not.toBeInTheDocument();
  });

  it('uses Pathological purple for its Goes here accent and keeps the risk badge out of the title flow', async () => {
    const { container } = renderPage('/waste-guide/pathological');
    expect(await screen.findByRole('heading', { level: 1, name: 'Pathological' })).toBeInTheDocument();
    const goesHere = screen.getByRole('heading', { level: 2, name: 'Goes here' });
    expect(goesHere).toHaveClass('border-waste-pathological', 'text-waste-pathological');
    expect(goesHere).not.toHaveClass('border-waste-sharps');
    const riskBadge = screen.getByTestId('waste-risk-badge');
    expect(riskBadge.parentElement).toHaveClass('flex', 'flex-wrap');
    expect(riskBadge.parentElement?.nextElementSibling).toBe(screen.getByRole('heading', { level: 1, name: 'Pathological' }));
    expect(await screen.findByRole('heading', { level: 3, name: 'Pathological Specimen Container' })).toBeInTheDocument();
    expect((await axe(container)).violations).toEqual([]);
  });
});
