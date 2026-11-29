import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { axe } from 'vitest-axe';
import { aboutMilestones, aboutPillars, aboutStory, claim_aboutBuiltInEgypt } from '../../content/about';
import { teamMembers } from '../../content/team';
import { t } from '../../lib/i18n';
import { AboutPage } from './About';

afterEach(cleanup);

describe('About page', () => {
  it('renders the story, local corridor image, milestones, principles, and team references', async () => {
    const { container } = render(<MemoryRouter><AboutPage /></MemoryRouter>);
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('We built the missing link between the clinic and the proof.');
    expect(container.querySelector('img[src="/media/about-earth-bag.png"]')).toHaveAttribute('loading', 'lazy');
    expect(container.querySelector('#about-milestones-title + ol')?.querySelectorAll('li')).toHaveLength(3);
    expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(12);
    expect(screen.getByText(t(claim_aboutBuiltInEgypt))).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Contact the team' })).toHaveAttribute('href', '/contact');
    expect((await axe(container)).violations).toEqual([]);
  });

  it('uses the supplied portrait for Mahmoud and keeps the remaining team portraits neutral', async () => {
    const { container } = render(<MemoryRouter><AboutPage /></MemoryRouter>);
    const cards = screen.getAllByTestId('about-team-member');
    expect(cards).toHaveLength(6);
    expect(teamMembers.map(({ name }) => name)).toEqual([
      'Mahmoud Hassan', 'Mariam Fathy', 'Omar Khaled', 'Nour El-Din Adel', 'Salma Ibrahim', 'Ahmed Tarek',
    ]);
    expect(teamMembers.filter(({ isLead }) => isLead).map(({ name }) => name)).toEqual(['Mahmoud Hassan']);
    expect(container.querySelector('article img')).toHaveAttribute('src', '/team/mahmoud-hassan.jpg');
    expect(container.querySelectorAll('article img')).toHaveLength(1);
    expect(container.querySelectorAll('article svg[role="presentation"]')).toHaveLength(5);
    expect(screen.getAllByText('Mahmoud Hassan')).toHaveLength(2);
    expect(screen.getAllByText('Mariam Fathy')).toHaveLength(2);
    expect(within(cards[0]!).getAllByText('Team Leader', { selector: '.sr-only' })).toHaveLength(1);
    expect(within(cards[1]!).queryByText('Team Leader')).not.toBeInTheDocument();
    expect(container.querySelector('a[href="#"]')).not.toBeInTheDocument();
    expect((await axe(container)).violations).toEqual([]);
  });

  it('keeps unverified narrative and milestone assertions marked as claims and avoids prohibited claims', () => {
    const claims = [
      ...Object.keys(aboutStory),
      ...aboutMilestones.map(({ detailKey }) => detailKey),
      ...aboutPillars.map(({ descriptionKey }) => descriptionKey),
      'claim_aboutBuiltInEgypt',
    ];
    expect(claims.every((claim) => claim.startsWith('claim_'))).toBe(true);
    const renderedCopy = [
      ...Object.values(aboutStory),
      ...teamMembers.map(({ name }) => name),
      'Digital Traceability',
      'Clear Handling',
      'Operational Calm',
    ].join(' ');
    expect(renderedCopy).not.toMatch(/licensed|certified|compliant|Ministry|EEAA|incinerat|incinerator|pilot|QR|research across|real person from Cairo|40 facilities/i);
  });
});
