import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { axe } from 'vitest-axe';
import { http, HttpResponse } from 'msw';
import { AuthProvider } from '../../lib/auth/AuthProvider';
import { login, getAdminInquiries, getAdminOverview, setAuthToken } from '../../lib/api';
import { site } from '../../content/site';
import { mockDb, DEMO_ADMIN_EMAIL, DEMO_ADMIN_PASSWORD } from '../../mocks/db';
import { server } from '../../mocks/server';
import { ContactPage } from './Contact';

function renderContact(path = '/contact', authenticated = false) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  return render(<QueryClientProvider client={queryClient}><MemoryRouter initialEntries={[path]}>
    {authenticated ? <AuthProvider><ContactPage /></AuthProvider> : <ContactPage />}
  </MemoryRouter></QueryClientProvider>);
}

async function completeContactForm(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByRole('textbox', { name: 'Full name' }), 'Leila Hassan');
  await user.type(screen.getByRole('textbox', { name: 'Facility' }), 'Leila Medical Clinic');
  await user.type(screen.getByRole('textbox', { name: 'E-mail' }), 'leila@clinic.test');
  await user.type(screen.getByRole('textbox', { name: 'Your message' }), 'Please share more about pickup options.');
}

afterEach(() => {
  cleanup();
  setAuthToken(null);
});

describe('Contact page', () => {
  it('prefills the inquiry topic from a valid query value and ignores invalid values', () => {
    renderContact('/contact?topic=shop');
    expect(screen.getByRole('radio', { name: 'Shop order' })).toBeChecked();
    const selectedTopic = screen.getByRole('radio', { name: 'Shop order' }).nextElementSibling;
    expect(selectedTopic).toHaveClass('bg-signal-500');
    expect(selectedTopic?.querySelector('span')).toHaveClass('text-ink-900');
    expect(selectedTopic).toHaveTextContent('Shop order');
    expect(screen.getByRole('region', { name: 'Other ways in' })).toHaveClass('bg-white');
    cleanup();
    renderContact('/contact?topic=unknown');
    expect(screen.getByRole('radio', { name: 'Pickups' })).toBeChecked();
  });

  it('shows the full compact form immediately, uses light labels, and includes hoverable contact tiles', () => {
    const { container } = renderContact();
    expect(screen.queryByText(/Questions about pickups/)).not.toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Your message' })).toHaveAttribute('rows', '2');
    expect(container.querySelector('form')?.className).toContain('[&_label]:!text-white');
    expect(container.querySelectorAll('.hover\\:-translate-y-1')).toHaveLength(9);
  });

  it('validates required fields, focusses an error summary, and does not send invalid data', async () => {
    const user = userEvent.setup();
    renderContact();
    await user.click(screen.getByRole('button', { name: 'Send message' }));
    await waitFor(() => expect(screen.getByRole('alert', { name: 'Please review the following fields.' })).toHaveFocus());
    expect(screen.getAllByText('Enter a name between 2 and 80 characters.')).toHaveLength(2);
    expect(mockDb.inquiries).toHaveLength(6);
    expect((await axe(document.body)).violations).toEqual([]);
  });

  it('submits Contact inquiries with the topic label as subject and they appear in Admin Inquiries and Overview', async () => {
    const user = userEvent.setup();
    renderContact('/contact?topic=packages');
    await completeContactForm(user);
    await user.click(screen.getByRole('radio', { name: 'Packages' }));
    await user.click(screen.getByRole('button', { name: 'Send message' }));

    expect(await screen.findByRole('status')).toHaveTextContent('Message sent. We will reply on working days.');
    expect(mockDb.inquiries.at(-1)).toMatchObject({ type: 'contact', subject: 'Packages', name: 'Leila Hassan', facility: 'Leila Medical Clinic', email: 'leila@clinic.test' });
    expect(mockDb.inquiries.at(-1)?.phone).toBeUndefined();

    await login({ email: DEMO_ADMIN_EMAIL, password: DEMO_ADMIN_PASSWORD });
    const inquiries = await getAdminInquiries();
    expect(inquiries.at(-1)).toMatchObject({ type: 'contact', subject: 'Packages', name: 'Leila Hassan' });
    const overview = await getAdminOverview();
    expect(overview.queues.newInquiries.rows.some(({ message }) => message.includes('pickup options'))).toBe(true);

    await user.click(screen.getByRole('button', { name: 'Send another message' }));
    expect(screen.getByRole('textbox', { name: 'Full name' })).toHaveValue('');
  });

  it('prefills editable contact details for an authenticated customer', async () => {
    await login({ email: 'mariam@nileclinic.medwaste.test', password: 'DemoCustomer123!' });
    renderContact('/contact', true);
    await waitFor(() => expect(screen.getByRole('textbox', { name: 'Facility' })).toHaveValue('Nile Family Clinic'));
    expect(screen.getByRole('textbox', { name: 'Full name' })).toHaveValue('Mariam Khaled');
    expect(screen.getByRole('textbox', { name: 'E-mail' })).toHaveValue('mariam@nileclinic.medwaste.test');
    expect(screen.getByRole('textbox', { name: 'Phone (optional)' })).toHaveValue('+201000000101');
    expect(screen.getByRole('textbox', { name: 'Facility' })).not.toBeDisabled();
  });

  it('shows a friendly rate-limit response and the configured direct contact values', async () => {
    server.use(http.post('/api/inquiries', () => HttpResponse.json({ code: 'RATE_LIMITED', message: 'Too many messages.' }, { status: 429 })));
    const user = userEvent.setup();
    const { container } = renderContact();
    expect(screen.getByText(site.phone)).toBeInTheDocument();
    expect(screen.getByText(site.email)).toBeInTheDocument();
    await completeContactForm(user);
    await user.click(screen.getByRole('button', { name: 'Send message' }));
    expect(await screen.findAllByText('Too many messages have been sent. Please try again in a few minutes.')).toHaveLength(2);
    expect(container.querySelector('a[href^="tel:"]')).not.toBeInTheDocument();
    expect((await axe(container)).violations).toEqual([]);
  });

  it('does not send submissions with a filled honeypot field', async () => {
    const user = userEvent.setup();
    const { container } = renderContact();
    await completeContactForm(user);
    fireEvent.change(container.querySelector<HTMLInputElement>('#contact-website')!, { target: { value: 'bot.example' } });
    await user.click(screen.getByRole('button', { name: 'Send message' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Message sent.');
    expect(mockDb.inquiries).toHaveLength(6);
  });
});
