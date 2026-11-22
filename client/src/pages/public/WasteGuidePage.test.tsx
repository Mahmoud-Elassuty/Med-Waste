import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { axe } from 'vitest-axe';
import { wasteTypes } from '../../content/wasteTypes';
import { WasteGuidePage } from './WasteGuidePage';

afterEach(cleanup);

function renderPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={queryClient}><MemoryRouter initialEntries={['/waste-guide']}><main><WasteGuidePage /></main></MemoryRouter></QueryClientProvider>);
}

describe('Waste Guide page section', () => {
  it('renders six ordered panels with their local images and detail links', async () => {
    const { container } = renderPage();
    const panels = await screen.findAllByTestId('waste-guide-page-panel');
    expect(panels.map((panel) => panel.getAttribute('data-waste-key'))).toEqual([
      'infectious', 'sharps', 'pathological', 'pharmaceutical', 'chemical', 'general',
    ]);
    expect(panels).toHaveLength(wasteTypes.length);
    expect(within(panels[0]!).getByRole('heading', { level: 2, name: 'Infectious' })).toBeInTheDocument();
    expect(panels.map((panel) => panel.getAttribute('href'))).toEqual(wasteTypes.map(({ key }) => `/waste-guide/${key}`));
    expect(Array.from(container.querySelectorAll('img')).map((image) => image.getAttribute('src'))).toEqual([
      '/waste-guide/infectious.jpg', '/waste-guide/sharps.jpg', '/waste-guide/pathological.jpg',
      '/waste-guide/pharmaceutical.jpg', '/waste-guide/chemical.jpg', '/waste-guide/general.jpg',
    ]);
    expect(panels.map((panel) => panel.textContent)).toEqual(expect.arrayContaining([
      expect.stringContaining('Blood-contaminated items'),
      expect.stringContaining('Needles, blades, lancets'),
      expect.stringContaining('Tissues and specimens'),
      expect.stringContaining('Expired or unused medicines'),
      expect.stringContaining('Reagents and disinfectants'),
      expect.stringContaining('Non-hazardous clinic waste'),
    ]));
    const exploreLinkText = within(panels[0]!).getByText('Explore stream');
    expect(exploreLinkText).toHaveClass('lg:opacity-0', 'lg:group-hover:opacity-100', 'lg:group-focus-visible:opacity-100');
    expect(panels[0]).toHaveClass('xl:hover:flex-[1.35]', '2xl:hover:flex-[1.65]');
    const photo = within(panels[0]!).getByRole('img', { name: 'Labeled red infectious waste bags in a clinical work area' });
    expect(photo).toHaveClass('xl:group-hover:scale-105', 'motion-reduce:transition-none');
    expect(within(panels[0]!).getByText('Blood-contaminated items')).toHaveClass('xl:whitespace-nowrap');
  });

  it('has one page title, meaningful photo alternatives, and no axe violations', async () => {
    const { container } = renderPage();
    await screen.findAllByTestId('waste-guide-page-panel');
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(container.querySelector('img[alt="Labeled red infectious waste bags in a clinical work area"]')).toBeInTheDocument();
    expect((await axe(container)).violations).toEqual([]);
  });
});
