import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { Logo } from './Logo';
import { LogoMark } from './LogoMark';

afterEach(cleanup);

describe('official logo lockup', () => {
  it.each([
    ['onLight', 'primary'],
    ['onDark', 'primary'],
    ['onDark', 'reverse'],
  ] as const)('has the MedWaste accessible name for %s / %s', (tone, variant) => {
    const { container } = render(<Logo tone={tone} variant={variant} />);
    expect(screen.getByRole('img', { name: 'MedWaste' })).toBeInTheDocument();
    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });

  it('keeps the small-size variant decorative and uses its distinct simplified trace', () => {
    const { container } = render(<LogoMark simplified />);
    const mark = container.querySelector('svg');
    expect(mark).toHaveAttribute('aria-hidden', 'true');
    expect(mark?.querySelector('path')?.getAttribute('d')).not.toEqual(
      render(<LogoMark />).container.querySelector('svg path')?.getAttribute('d'),
    );
  });
});
