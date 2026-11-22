import { describe, expect, it } from 'vitest';
import { buildOrganizationJsonLd } from './HomeSeo';
import type { SiteContent } from '../../content/site';

const emptySite: SiteContent = {
  address: '', phone: '', email: '', hours: '',
  socialUrls: { linkedin: '', facebook: '', whatsapp: '' },
  license: undefined,
};

describe('Home structured data', () => {
  it('skips Organization JSON-LD while site values are placeholders', () => {
    expect(buildOrganizationJsonLd(emptySite)).toBeNull();
  });

  it('uses configured site contact and social values only', () => {
    expect(buildOrganizationJsonLd({
      ...emptySite,
      address: 'Approved address',
      email: 'contact@example.test',
      phone: '+20 100 000 0000',
      socialUrls: { linkedin: 'https://example.test/company', facebook: '', whatsapp: '' },
    })).toEqual({
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: 'MedWaste',
      address: 'Approved address',
      email: 'contact@example.test',
      telephone: '+20 100 000 0000',
      sameAs: ['https://example.test/company'],
    });
  });
});
