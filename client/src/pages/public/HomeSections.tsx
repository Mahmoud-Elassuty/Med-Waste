import { t } from '../../lib/i18n';

export function PackagesSection() {
  return <section id="packages" aria-labelledby="home-packages-heading" className="scroll-mt-20"><h2 id="home-packages-heading" className="sr-only">{t('homePackagesHeading')}</h2></section>;
}

export function ShopSection() {
  return <section id="shop" aria-labelledby="home-shop-heading" className="scroll-mt-20"><h2 id="home-shop-heading" className="sr-only">{t('homeShopHeading')}</h2></section>;
}

export function WasteGuideSection() {
  return <section id="waste-guide" aria-labelledby="home-waste-guide-heading" className="scroll-mt-20"><h2 id="home-waste-guide-heading" className="sr-only">{t('homeWasteGuideHeading')}</h2></section>;
}

export function PartnersSection() {
  return <section id="partners" aria-labelledby="home-partners-heading"><h2 id="home-partners-heading" className="sr-only">{t('homePartnersHeading')}</h2></section>;
}

export function CtaSection() {
  return <section id="cta" aria-labelledby="home-cta-heading"><h2 id="home-cta-heading" className="sr-only">{t('homeCtaHeading')}</h2></section>;
}
