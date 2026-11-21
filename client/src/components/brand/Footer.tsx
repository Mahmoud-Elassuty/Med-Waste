import { Link } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faEnvelope, faPhone } from '@fortawesome/free-solid-svg-icons';
import { faFacebookF, faLinkedinIn, faWhatsapp } from '@fortawesome/free-brands-svg-icons';
import { Logo } from './Logo';
import { Container } from '../ui/Container';
import { Eyebrow } from '../ui/Eyebrow';
import { t } from '../../lib/i18n';
import { shouldShowPlaceholderNotes } from './placeholderNotes';

// PLACEHOLDER: needs real content/legal review before public release.
const contactPlaceholders = { address: 'footerAddress', phone: 'footerPhone', email: 'footerEmail', hours: 'footerHours' } as const;

/** Dark brand footer; compact mode is used in signed-in customer layouts. */
export function Footer({ compact = false }: { compact?: boolean }) {
  const showPlaceholderNotes = shouldShowPlaceholderNotes(import.meta.env.DEV, import.meta.env.VITE_SHOW_PLACEHOLDER_NOTES);
  if (compact) return <footer className="border-t border-white/10 bg-ink-900 py-5 text-white-50"><Container className="flex flex-col items-center justify-between gap-3 text-center text-xs sm:flex-row sm:text-left"><Logo tone="onDark" size="sm" /><span>{t('footerCopyright')}</span><span className="font-mono text-[10px] uppercase tracking-widest text-signal-500">{t('footerSecondary')}</span></Container></footer>;
  return <footer className="bg-ink-900 text-white-50">
    <Container className="grid gap-12 py-14 md:grid-cols-[1.4fr_2fr] md:gap-16">
      <div className="grid content-start justify-items-start gap-5"><Logo tone="onDark" size="lg" /><p className="max-w-xs text-sm leading-6 text-mist-100">{t(contactPlaceholders.address)}</p>
        <div className="flex gap-3" aria-label={t('footerSocial')}>
          {[
            { icon: faLinkedinIn, label: 'LinkedIn', href: 'https://www.linkedin.com/' }, // PLACEHOLDER
            { icon: faFacebookF, label: 'Facebook', href: 'https://www.facebook.com/' }, // PLACEHOLDER
            { icon: faWhatsapp, label: 'WhatsApp', href: 'https://wa.me/' }, // PLACEHOLDER
          ].map(({ icon, label, href }) => <a key={label} href={href} aria-label={label} rel="noopener noreferrer" target="_blank" className="grid h-10 w-10 place-items-center rounded-full border border-white/20 text-white-50 hover:border-signal-500 hover:text-signal-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500"><FontAwesomeIcon icon={icon} aria-hidden="true" /></a>)}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
        <FooterColumn title={t('footerQuickLinks')} links={[[t('navPackages'), '/packages'], [t('navShop'), '/shop'], [t('navWasteGuide'), '/waste-guide'], [t('navAbout'), '/about'], [t('navContact'), '/contact']]} />
        <FooterColumn title={t('footerLegal')} links={[[t('footerTerms'), '/terms'], [t('footerPrivacy'), '/privacy'], [t('footerPolicy'), '/medical-waste-policy'], [t('footerVerify'), '/manifests/verify']]} />
        <div className="grid content-start gap-4"><Eyebrow className="text-signal-500">{t('footerContact')}</Eyebrow><a className="flex items-center gap-2 text-sm text-mist-100 hover:text-white" href={`tel:${t(contactPlaceholders.phone)}`}><FontAwesomeIcon icon={faPhone} aria-hidden="true" />{t(contactPlaceholders.phone)}</a><a className="flex items-center gap-2 text-sm text-mist-100 hover:text-white" href={`mailto:${t(contactPlaceholders.email)}`}><FontAwesomeIcon icon={faEnvelope} aria-hidden="true" />{t(contactPlaceholders.email)}</a><p className="text-xs text-mist-100">{t(contactPlaceholders.hours)}</p></div>
      </div>
    </Container>
    {/* PLACEHOLDER: needs real content/legal review; this is not a licensing claim. */}
    <Container id="footer-contact" className="border-t border-white/10 py-5"><div className="flex flex-col gap-3 text-xs text-mist-100 sm:flex-row sm:items-center sm:justify-between"><span>{t('footerCopyright')}</span><span>{t('footerSecondary')}</span>{showPlaceholderNotes && <span className="font-mono text-[10px] uppercase tracking-widest text-signal-500">LICENSING DETAILS PENDING VERIFICATION</span>}</div>{showPlaceholderNotes && <p className="mt-3 text-[11px] text-slate-500">Placeholder contact details. Replace before launch.</p>}</Container>
  </footer>;
}

function FooterColumn({ title, links }: { title: string; links: [string, string][] }) {
  return <div className="grid content-start gap-4"><Eyebrow className="text-signal-500">{title}</Eyebrow>{links.map(([label, to]) => <Link key={to} to={to} className="text-sm text-mist-100 transition-colors hover:text-signal-500">{label}</Link>)}</div>;
}
