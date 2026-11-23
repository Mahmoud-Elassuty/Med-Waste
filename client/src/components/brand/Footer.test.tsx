import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { Footer } from './Footer';

afterEach(cleanup);

describe('public footer', () => {
  it('hides the license line when site.license is undefined and omits Design delivery', () => {
    render(<MemoryRouter><Footer /></MemoryRouter>);
    expect(screen.queryByTestId('footer-license')).not.toBeInTheDocument();
    expect(screen.queryByText(/Design delivery/i)).not.toBeInTheDocument();
  });

  it('shows quick links, legal links, Verify Manifest, copyright year, and tagline', () => {
    const { container } = render(<MemoryRouter><Footer /></MemoryRouter>);
    expect(container.querySelector('footer')).toHaveClass('bg-footer');
    expect(container.querySelector('footer')?.className).not.toMatch(/(?:bg|text|border)-\[#/);
    expect(screen.getByText('Egypt')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '+20 000 000 0000' })).toHaveAttribute('href', 'tel:+200000000000');
    expect(screen.getByRole('link', { name: 'hello@example.com' })).toHaveAttribute('href', 'mailto:hello@example.com');
    expect(screen.getByRole('link', { name: 'Packages' })).toHaveAttribute('href', '/packages');
    expect(screen.getByRole('link', { name: 'Terms & Conditions' })).toHaveAttribute('href', '/terms');
    expect(screen.getByRole('link', { name: 'Privacy Policy' })).toHaveAttribute('href', '/privacy');
    expect(screen.getByRole('link', { name: 'Medical Waste Policy' })).toHaveAttribute('href', '/medical-waste-policy');
    expect(screen.getByRole('link', { name: 'Verify Manifest' })).toHaveAttribute('href', '/verify');
    expect(screen.getByText(`© ${new Date().getFullYear()} MedWaste. All rights reserved.`)).toBeInTheDocument();
    expect(screen.getByText('Every pickup, traced.')).toBeInTheDocument();
    expect(screen.getByText('Sat–Thu')).toBeInTheDocument();
    expect(screen.queryByText('Placeholder contact details. Replace before launch.')).not.toBeInTheDocument();
    expect(screen.queryByText('Licensing details pending verification')).not.toBeInTheDocument();
  });
});
