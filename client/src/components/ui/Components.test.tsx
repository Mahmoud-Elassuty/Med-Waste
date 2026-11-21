import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { Button } from './Button';
import { Modal } from './Modal';
import { Navbar } from '../brand/Navbar';
import { StatusChip, WasteChip, RiskBadge } from './Chips';
import { Table } from './Table';

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('shared UI foundations', () => {
  it('loading buttons cannot be clicked and expose aria-busy', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(<Button loading onClick={onClick}>Save</Button>);
    const button = screen.getByRole('button', { name: 'Save' });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('aria-busy', 'true');
    await user.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('modal traps focus and closes on Escape', async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    render(<><button type="button">Outside</button><Modal open onOpenChange={onOpenChange} title="Dialog"><button type="button">First</button><button type="button">Last</button></Modal></>);
    const first = await screen.findByRole('button', { name: 'First' });
    const last = screen.getByRole('button', { name: 'Last' });
    last.focus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Close' })).toHaveFocus();
    await user.tab();
    expect(first).toHaveFocus();
    await user.keyboard('{Escape}');
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
  });

  it('status, waste, and risk chips always include readable text', () => {
    render(<><StatusChip status="OnTheWay" /><WasteChip type="sharps" /><RiskBadge level="high" /></>);
    expect(screen.getByText('On the way')).toBeInTheDocument();
    expect(screen.getByText('Sharps')).toBeInTheDocument();
    expect(screen.getByText('High risk')).toBeInTheDocument();
  });

  it('navbar transitions from transparent to solid after 80px', () => {
    let scrollY = 0;
    Object.defineProperty(window, 'scrollY', { configurable: true, get: () => scrollY });
    render(<MemoryRouter><Navbar hasHero /></MemoryRouter>);
    expect(document.querySelector('header')).toHaveAttribute('data-nav-state', 'transparent');
    scrollY = 81;
    fireEvent.scroll(window);
    expect(document.querySelector('header')).toHaveAttribute('data-nav-state', 'solid');
  });

  it('table renders empty and loading states', () => {
    const columns = [{ key: 'name', label: 'Name' }];
    const rowKey = (row: { id: string }) => row.id;
    const { rerender } = render(<Table columns={columns} rows={[]} rowKey={rowKey} />);
    expect(screen.getAllByText('No rows to show.').length).toBeGreaterThan(0);
    rerender(<Table columns={columns} rows={[]} rowKey={rowKey} loading loadingRows={2} />);
    expect(screen.queryAllByText('No rows to show.')).toHaveLength(0);
    expect(document.querySelectorAll('[aria-hidden="true"]').length).toBeGreaterThan(0);
  });
});
