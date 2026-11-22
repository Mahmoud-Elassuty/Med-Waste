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
    render(<MemoryRouter><Footer /></MemoryRouter>);
    expect(screen.getByRole('link', { name: 'Packages' })).toHaveAttribute('href', '/packages');
    expect(screen.getByRole('link', { name: 'Terms & Conditions' })).toHaveAttribute('href', '/terms');
    expect(screen.getByRole('link', { name: 'Privacy Policy' })).toHaveAttribute('href', '/privacy');
    expect(screen.getByRole('link', { name: 'Medical Waste Policy' })).toHaveAttribute('href', '/medical-waste-policy');
    expect(screen.getByRole('link', { name: 'Verify Manifest' })).toHaveAttribute('href', '/verify');
    expect(screen.getByText(`© ${new Date().getFullYear()} MedWaste. All rights reserved.`)).toBeInTheDocument();
    expect(screen.getByText('Every pickup, traced.')).toBeInTheDocument();
  });
});
