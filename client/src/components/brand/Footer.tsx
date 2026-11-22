import { Link } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faEnvelope, faPhone } from '@fortawesome/free-solid-svg-icons';
import { faFacebookF, faLinkedinIn, faWhatsapp } from '@fortawesome/free-brands-svg-icons';
import { Logo } from './Logo';
import { Container } from '../ui/Container';
import { Eyebrow } from '../ui/Eyebrow';
import { t, formatFooterCopyright } from '../../lib/i18n';
import { site } from '../../content/site';
import { shouldShowPlaceholderNotes } from './placeholderNotes';

const socialLinks = [
  { icon: faLinkedinIn, label: 'footerLinkedIn', href: site.socialUrls.linkedin },
  { icon: faFacebookF, label: 'footerFacebook', href: site.socialUrls.facebook },
  { icon: faWhatsapp, label: 'footerWhatsApp', href: site.socialUrls.whatsapp },
] as const;

/** Dark brand footer; compact mode is used in signed-in customer layouts. */
export function Footer({ compact = false }: { compact?: boolean }) {
  const showPlaceholderNotes = shouldShowPlaceholderNotes(import.meta.env.DEV);

  if (compact) return <footer className="border-t border-white/10 bg-ink-900 py-5 text-white-50">
    <Container className="flex flex-col items-center justify-between gap-3 text-center text-xs sm:flex-row sm:text-left">
      <Logo tone="onDark" size="sm" />
      <span>{formatFooterCopyright()}</span>
      <span className="font-mono text-[10px] uppercase tracking-widest text-signal-500">{t('footerSecondary')}</span>
      {site.license && <span data-testid="footer-license">{site.license}</span>}
    </Container>
  </footer>;

  return <footer className="bg-ink-900 text-white-50">
    <Container className="grid gap-12 py-14 md:grid-cols-[1.4fr_2fr] md:gap-16">
      <div className="grid content-start justify-items-start gap-5">
        <Logo tone="onDark" size="lg" />
        {site.address && <p className="max-w-xs text-sm leading-6 text-mist-100">{site.address}</p>}
        {socialLinks.some(({ href }) => href) && <nav aria-label={t('footerSocial')} className="flex gap-3">
          {socialLinks.filter(({ href }) => href).map(({ icon, label, href }) => <a key={label} href={href} aria-label={t(label)} rel="noopener noreferrer" target="_blank" className="grid h-10 w-10 place-items-center rounded-full border border-white/20 text-white-50 hover:border-signal-500 hover:text-signal-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500">
            <FontAwesomeIcon icon={icon} aria-hidden="true" />
          </a>)}
        </nav>}
      </div>

      <div className="grid grid-cols-2 gap-8 lg:grid-cols-3">
        <FooterColumn title={t('footerQuickLinks')} links={[[t('navPackages'), '/packages'], [t('navShop'), '/shop'], [t('navWasteGuide'), '/waste-guide'], [t('navAbout'), '/about'], [t('navContact'), '/contact']]} />
        <FooterColumn title={t('footerLegal')} links={[[t('footerTerms'), '/terms'], [t('footerPrivacy'), '/privacy'], [t('footerPolicy'), '/medical-waste-policy'], [t('footerVerify'), '/verify']]} />
        <div className="grid content-start gap-4">
          <Eyebrow className="text-signal-500">{t('footerContact')}</Eyebrow>
          {site.phone && <a className="flex items-center gap-2 text-sm text-mist-100 hover:text-white" href={`tel:${site.phone.replace(/[^\d+]/g, '')}`}><FontAwesomeIcon icon={faPhone} aria-hidden="true" />{site.phone}</a>}
          {site.email && <a className="flex items-center gap-2 text-sm text-mist-100 hover:text-white" href={`mailto:${site.email}`}><FontAwesomeIcon icon={faEnvelope} aria-hidden="true" />{site.email}</a>}
          {site.hours && <p className="text-xs text-mist-100">{site.hours}</p>}
        </div>
      </div>
    </Container>

    <Container id="footer-contact" className="border-t border-white/10 py-5">
      <div className="flex flex-col gap-3 text-xs text-mist-100 sm:flex-row sm:items-center sm:justify-between">
        <span>{formatFooterCopyright()}</span>
        <span>{t('footerSecondary')}</span>
        {site.license && <span data-testid="footer-license">{site.license}</span>}
      </div>
      {showPlaceholderNotes && !site.license && <p className="mt-3 font-mono text-[10px] uppercase tracking-widest text-signal-500">{t('footerPendingLicense')}</p>}
      {showPlaceholderNotes && (!site.address || !site.phone || !site.email || !site.hours) && <p className="mt-2 text-[11px] text-mist-100">{t('footerPlaceholderContact')}</p>}
    </Container>
  </footer>;
}

function FooterColumn({ title, links }: { title: string; links: [string, string][] }) {
  return <div className="grid content-start gap-4">
    <Eyebrow className="text-signal-500">{title}</Eyebrow>
    {links.map(([label, to]) => <Link key={to} to={to} className="text-sm text-mist-100 transition-colors hover:text-signal-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500">{label}</Link>)}
  </div>;
}
