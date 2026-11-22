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

/** Light brand footer; compact mode is used in signed-in customer layouts. */
export function Footer({ compact = false }: { compact?: boolean }) {
  const showPlaceholderNotes = shouldShowPlaceholderNotes(import.meta.env.DEV, import.meta.env.VITE_SHOW_PLACEHOLDER_NOTES, import.meta.env.PROD);

  if (compact) return <footer className="border-t border-mist-100 bg-footer py-5 text-ink-900">
    <Container className="flex flex-col items-center justify-between gap-3 text-center text-xs sm:flex-row sm:text-left">
      <Logo tone="onLight" size="sm" />
      <span>{formatFooterCopyright()}</span>
      <span className="font-mono text-[10px] uppercase tracking-widest text-slate-500">{t('footerSecondary')}</span>
      {site.license && <span data-testid="footer-license">{site.license}</span>}
    </Container>
  </footer>;

  return <footer className="bg-footer text-ink-900">
    <Container className="grid gap-12 py-14 md:grid-cols-[1.4fr_2fr] md:gap-16">
      <div className="grid content-start justify-items-start gap-5">
        <Logo tone="onLight" size="lg" />
        {site.address && <p className="max-w-xs text-sm leading-6 text-slate-500">{site.address}</p>}
        {socialLinks.some(({ href }) => href) && <nav aria-label={t('footerSocial')} className="flex gap-3">
          {socialLinks.filter(({ href }) => href).map(({ icon, label, href }) => <a key={label} href={href} aria-label={t(label)} rel="noopener noreferrer" target="_blank" className="grid h-10 w-10 place-items-center rounded-full border border-mist-100 bg-white text-slate-500 hover:border-teal-700 hover:text-teal-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink-900">
            <FontAwesomeIcon icon={icon} aria-hidden="true" />
          </a>)}
        </nav>}
      </div>

      <div className="grid grid-cols-2 gap-8 lg:grid-cols-3">
        <FooterColumn title={t('footerQuickLinks')} links={[[t('navPackages'), '/packages'], [t('navShop'), '/shop'], [t('navWasteGuide'), '/waste-guide'], [t('navAbout'), '/about'], [t('navContact'), '/contact']]} />
        <FooterColumn title={t('footerLegal')} links={[[t('footerTerms'), '/terms'], [t('footerPrivacy'), '/privacy'], [t('footerPolicy'), '/medical-waste-policy'], [t('footerVerify'), '/verify']]} />
        <div className="grid content-start gap-4">
          <Eyebrow className="text-teal-700">{t('footerContact')}</Eyebrow>
          {site.phone && <a className="flex items-center gap-2 text-sm text-slate-500 hover:text-teal-700" href={`tel:${site.phone.replace(/[^\d+]/g, '')}`}><FontAwesomeIcon icon={faPhone} aria-hidden="true" />{site.phone}</a>}
          {site.email && <a className="flex items-center gap-2 text-sm text-slate-500 hover:text-teal-700" href={`mailto:${site.email}`}><FontAwesomeIcon icon={faEnvelope} aria-hidden="true" />{site.email}</a>}
          {site.hours && <p className="text-xs text-slate-500">{site.hours}</p>}
        </div>
      </div>
    </Container>

    <Container id="footer-contact" className="border-t border-mist-100 py-5">
      <div className="flex flex-col gap-3 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
        <span>{formatFooterCopyright()}</span>
        <span>{t('footerSecondary')}</span>
        {site.license && <span data-testid="footer-license">{site.license}</span>}
      </div>
      {showPlaceholderNotes && !site.license && <p className="mt-3 font-mono text-[10px] uppercase tracking-widest text-teal-700">{t('footerPendingLicense')}</p>}
      {showPlaceholderNotes && hasPlaceholderContact() && <p className="mt-2 text-[11px] text-slate-500">{t('footerPlaceholderContact')}</p>}
    </Container>
  </footer>;
}

function hasPlaceholderContact(): boolean {
  return site.address === 'Egypt' ||
    site.phone.includes('000') ||
    site.email.endsWith('@example.com') ||
    site.hours === 'Sat–Thu' ||
    Object.values(site.socialUrls).some((url) => url === '#');
}

function FooterColumn({ title, links }: { title: string; links: [string, string][] }) {
  return <div className="grid content-start gap-4">
    <Eyebrow className="text-teal-700">{title}</Eyebrow>
    {links.map(([label, to]) => <Link key={to} to={to} className="text-sm text-slate-500 transition-colors hover:text-teal-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink-900">{label}</Link>)}
  </div>;
}
