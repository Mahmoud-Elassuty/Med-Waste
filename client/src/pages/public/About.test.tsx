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
    expect(screen.getAllByRole('heading', { level: 3 }).length).toBeGreaterThanOrEqual(4);
    expect(screen.getByText(t(claim_aboutBuiltInEgypt))).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Contact the team' })).toHaveAttribute('href', '/contact');
    expect((await axe(container)).violations).toEqual([]);
  });

  it('shows Mahmoud first with his role, links, and team leader badge', async () => {
    const { container } = render(<MemoryRouter><AboutPage /></MemoryRouter>);
    const cards = screen.getAllByTestId('about-team-member');
    expect(cards).toHaveLength(1);
    expect(teamMembers.map(({ name }) => name)).toEqual([
      'Mahmoud Hassan', 'Ahmed Shawky', 'Esraa Osama', 'Mahmoud Mordi', 'Saif AlSharkawy', 'Haneen Mahmoud',
    ]);
    expect(teamMembers.filter(({ isLead }) => isLead).map(({ name }) => name)).toEqual(['Mahmoud Hassan']);
    expect(within(cards[0]!).getByRole('img', { name: 'Mahmoud Hassan' })).toHaveAttribute('src', '/team/mahmoud-hassan.jpg');
    expect(within(cards[0]!).getByText('Full Stack Developer')).toBeInTheDocument();
    expect(within(cards[0]!).getByText('Team Leader')).toBeInTheDocument();
    expect(within(cards[0]!).getByText('Project Manager')).toBeInTheDocument();
    expect(within(cards[0]!).getByRole('link', { name: 'Mahmoud Hassan on LinkedIn' })).toHaveAttribute('href', 'https://www.linkedin.com/in/mahmoud-hassan17');
    expect(within(cards[0]!).getByRole('link', { name: 'Mahmoud Hassan on GitHub' })).toHaveAttribute('href', 'https://github.com/Mahmoud-Elassuty');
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
