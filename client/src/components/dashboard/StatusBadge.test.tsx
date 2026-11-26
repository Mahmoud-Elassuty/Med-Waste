import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { t } from '../../lib/i18n';
import { statusBadgeMap, StatusBadge } from './StatusBadge';

describe('StatusBadge', () => {
  it('maps every subscription, pickup, order, and inquiry state to a dot and a text label', () => {
    for (const [kind, statuses] of Object.entries(statusBadgeMap)) {
      for (const [status, meta] of Object.entries(statuses)) {
        const { container, unmount } = render(<StatusBadge kind={kind as 'subscription' | 'pickup' | 'order' | 'inquiry'} status={status as never} />);
        expect(container.querySelector('[aria-hidden="true"]')).toHaveClass('rounded-full');
        expect(screen.getByText(t(meta.label))).toBeInTheDocument();
        unmount();
      }
    }
  });

  it('passes axe with text and dot together', async () => {
    const { container } = render(<StatusBadge kind="subscription" status="pending" />);
    expect((await axe(container)).violations).toEqual([]);
  });
});
