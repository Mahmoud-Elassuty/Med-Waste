import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import type { IconProp } from '@fortawesome/fontawesome-svg-core';
import { faArrowRight, faBagShopping, faBoxOpen, faCheck, faPlus, faRotateRight, faTruck } from '@fortawesome/free-solid-svg-icons';
import type { ProductCategory, WasteType, ProductPublicDTO } from '@medwaste/shared';
import { partners as partnerData, type Partner } from '../../content/partners';
import { useFeaturedProducts, usePackages } from '../../hooks';
import { cartStore, openCartDrawer } from '../../lib/cart';
import { formatMoney } from '../../lib/format';
import { t, type TranslationKey } from '../../lib/i18n';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Container } from '../../components/ui/Container';
import { EmptyState } from '../../components/ui/EmptyState';
import { Eyebrow } from '../../components/ui/Eyebrow';
import { Skeleton } from '../../components/ui/Skeleton';
import { LogoMark } from '../../components/brand/LogoMark';
import { HoverLift, PressScale, Reveal, RevealGroup, RevealItem } from '../../lib/motion/primitives';
import { PackagePlanCard } from '../../components/packages/PackagePlanCard';
import { CompactPlanCard } from '../../components/packages/CompactPlanCard';

const categoryLabels: Record<ProductCategory, TranslationKey> = {
  containers: 'shopCategoryContainers',
  bags: 'shopCategoryBags',
  safety: 'shopCategorySafety',
  labels: 'shopCategoryLabels',
  cleaning: 'shopCategoryCleaning',
  tools: 'shopCategoryTools',
};

const wasteDotClasses: Record<WasteType, string> = {
  infectious: 'bg-waste-infectious',
  sharps: 'bg-waste-sharps',
  pathological: 'bg-waste-pathological',
  pharmaceutical: 'bg-waste-pharmaceutical',
  chemical: 'bg-waste-chemical',
  general: 'bg-waste-general',
};

const productCategoryDotClasses: Record<ProductCategory, string> = {
  containers: 'text-signal-500',
  bags: 'text-waste-infectious',
  safety: 'text-teal-700',
  labels: 'text-teal-500',
  cleaning: 'text-slate-500',
  tools: 'text-slate-500',
};

export function PackagesSection() {
  const { data, isLoading, isError, refetch } = usePackages();
  const sortedPackages = [...(data ?? [])].sort((first, second) => first.sortOrder - second.sortOrder);

  return <section id="packages" aria-labelledby="home-packages-heading" className="scroll-mt-20 bg-white py-8 sm:py-20 lg:py-28">
    <Container>
      <div className="grid items-center gap-5 sm:gap-10 lg:grid-cols-[minmax(0,0.78fr)_minmax(0,1.22fr)] lg:gap-12 xl:gap-16">
        <Reveal className="max-w-xl">
          <div className="hidden sm:block"><FeatureTile icon={faTruck} tone="teal" /></div>
          <Eyebrow className="mt-5">{t('homePackagesEyebrow')}</Eyebrow>
          <h2 id="home-packages-heading" className="mt-2 max-w-lg font-display text-[clamp(1.9rem,4vw,3.5rem)] font-semibold leading-[1.04] tracking-[-0.04em] text-ink-900 sm:mt-3 sm:leading-[0.98]">{t('homePackagesTitle')}</h2>
          <p className="mt-3 hidden max-w-lg text-sm leading-6 text-slate-500 sm:mt-5 sm:block sm:text-base sm:leading-7">{t('homePackagesDescription')}</p>
          <Button to="/packages" variant="secondary" trailingIcon={faArrowRight} className="mt-4 sm:mt-7">{t('homePackagesViewAll')}</Button>
        </Reveal>

        <div className="min-w-0">
          {isLoading && <PackageSkeletons />}
          {isError && <RetryPanel message={t('homePackagesError')} onRetry={() => { void refetch(); }} />}
          {!isLoading && !isError && sortedPackages.length === 0 && <EmptyState icon={faBoxOpen} title={t('homePackagesEmptyTitle')} description={t('homePackagesEmptyDescription')} />}
          {!isLoading && !isError && sortedPackages.length > 0 && <>
            <RevealGroup className="grid grid-cols-3 items-stretch gap-2 sm:gap-4">
              {sortedPackages.map((plan) => <RevealItem key={plan.code} direction="right" className="min-w-0"><div className="h-full sm:hidden"><CompactPlanCard plan={plan} /></div><div className="hidden sm:block"><HoverLift><PackagePlanCard plan={plan} variant="home" /></HoverLift></div></RevealItem>)}
            </RevealGroup>
            <div className="mt-4 text-center sm:mt-6 sm:text-right">
              <Link to="/contact?topic=custom" className="inline-flex items-center gap-2 rounded px-2 py-2 text-xs font-semibold text-teal-700 transition-colors hover:text-ink-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500">{t('homePackagesCustomPlan')}<FontAwesomeIcon aria-hidden="true" icon={faArrowRight} /></Link>
            </div>
          </>}
        </div>
      </div>
    </Container>
  </section>;
}

function PackageSkeletons() {
  return <div role="status" aria-label={t('homePackagesLoading')} aria-busy="true" className="grid grid-cols-3 gap-2 sm:gap-4">
    {Array.from({ length: 3 }, (_, index) => <div key={index} className="grid min-h-44 content-start gap-2 rounded-2xl border border-mist-100 bg-white p-2 shadow-sm sm:min-h-[20rem] sm:gap-5 sm:rounded-3xl sm:p-5">
      <Skeleton shape="text" className="w-2/3" /><Skeleton shape="text" className="h-12 w-full" />
      <div className="flex gap-2"><Skeleton shape="circle" className="h-4 w-4" /><Skeleton shape="circle" className="h-4 w-4" /><Skeleton shape="circle" className="h-4 w-4" /><Skeleton shape="circle" className="h-4 w-4" /></div>
      <Skeleton shape="text" className="w-3/4" /><Skeleton shape="text" className="mt-4 h-10 w-2/3" />
    </div>)}
  </div>;
}

export function ShopSection() {
  const { data, isLoading, isError, refetch } = useFeaturedProducts();
  const featuredProducts = data ?? [];

  return <section id="shop" aria-labelledby="home-shop-heading" className="scroll-mt-20 bg-white-50 py-8 sm:py-20 lg:py-28">
    <Container>
      <div className="grid items-center gap-5 sm:gap-10 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.75fr)] lg:gap-12 xl:gap-16">
        <div className="order-2 min-w-0 lg:order-1">
          {isLoading && <ProductSkeletons />}
          {isError && <RetryPanel message={t('homeShopError')} onRetry={() => { void refetch(); }} />}
          {!isLoading && !isError && featuredProducts.length === 0 && <EmptyState icon={faBoxOpen} title={t('homeShopEmptyTitle')} description={t('homeShopEmptyDescription')} />}
          {!isLoading && !isError && featuredProducts.length > 0 && <RevealGroup className="grid grid-cols-3 items-stretch gap-2 sm:gap-4">
            {featuredProducts.slice(0, 3).map((product) => <RevealItem key={product.sku} direction="left" className="min-w-0"><ProductCard product={product} /></RevealItem>)}
          </RevealGroup>}
        </div>

        <Reveal className="order-1 max-w-xl lg:order-2 lg:justify-self-end">
          <div className="hidden sm:block"><FeatureTile icon={faBagShopping} tone="signal" /></div>
          <Eyebrow className="mt-5">{t('claim_homeShopCertifiedSupplies')}</Eyebrow>
          <h2 id="home-shop-heading" className="mt-2 max-w-lg font-display text-[clamp(1.9rem,4vw,3.5rem)] font-semibold leading-[1.04] tracking-[-0.04em] text-ink-900 sm:mt-3 sm:leading-[0.98]">{t('homeShopTitle')}</h2>
          <p className="mt-5 hidden max-w-lg text-sm leading-6 text-slate-500 sm:block sm:text-base sm:leading-7">{t('claim_homeShopMinistryCompliant')} {t('homeShopDescriptionMiddle')} {t('claim_homeShop48HourDelivery')}</p>
          <Button to="/shop" variant="secondary" trailingIcon={faArrowRight} className="mt-4 sm:mt-7">{t('homeShopViewAll')}</Button>
        </Reveal>
      </div>
    </Container>
  </section>;
}

function ProductCard({ product }: { product: ProductPublicDTO }) {
  const [added, setAdded] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const timerId = useRef<ReturnType<typeof setTimeout> | null>(null);
  const firstWasteType = product.wasteTypes[0];

  useEffect(() => () => { if (timerId.current) clearTimeout(timerId.current); }, []);

  const addToCart = () => {
    cartStore.add(product.sku);
    openCartDrawer();
    setAdded(true);
    setStatusMessage(t('homeShopAdded'));
    if (timerId.current) clearTimeout(timerId.current);
    timerId.current = setTimeout(() => {
      setAdded(false);
      setStatusMessage('');
      timerId.current = null;
    }, 1500);
  };

  return <Card data-testid="product-card" data-product-sku={product.sku} className="group flex h-full min-w-0 flex-col overflow-hidden rounded-3xl shadow-sm transition-shadow hover:shadow-lg">
    <Link to={`/shop/${product.slug}`} aria-label={`${t('shopViewProduct')}: ${product.name}`} className="block overflow-hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-signal-500">
      <div className="transition-transform duration-300 group-hover:scale-[1.035] motion-reduce:transition-none"><ProductImage product={product} /></div>
    </Link>
    <div className="flex flex-1 flex-col p-2 sm:p-5">
      <div className="hidden items-center gap-2 sm:flex">
        <span data-testid="product-waste-dot" aria-hidden="true" className={`h-1.5 w-1.5 shrink-0 rounded-full ${firstWasteType ? wasteDotClasses[firstWasteType] : 'bg-slate-500'}`} />
        <p className="font-mono text-[8px] font-medium uppercase tracking-[0.16em] text-slate-500">{t(categoryLabels[product.category])}</p>
      </div>
      <h3 className="mt-1 min-h-10 font-display text-[11px] font-semibold leading-tight text-ink-900 sm:mt-3 sm:min-h-12 sm:text-lg"><Link to={`/shop/${product.slug}`} className="rounded transition-colors hover:text-teal-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500">{product.name}</Link></h3>
      <p className="mt-1 break-all font-mono text-[9px] font-semibold text-ink-900 sm:mt-3 sm:text-xs">{formatMoney(product.price)}</p>
      <div className="mt-auto pt-2 sm:pt-5">
        <button type="button" disabled={product.stock === 0} onClick={addToCart} aria-label={`${t('homeShopAddToCart')}: ${product.name}`} className="grid h-8 w-full place-items-center rounded-lg bg-signal-500 text-ink-900 transition-colors hover:bg-signal-500/80 disabled:opacity-40 sm:hidden"><FontAwesomeIcon icon={added ? faCheck : faPlus} aria-hidden="true" /></button>
        <Button
          type="button"
          variant={added ? 'secondary' : 'primary'}
          size="sm"
          disabled={product.stock === 0}
          leadingIcon={product.stock === 0 ? undefined : added ? faCheck : faPlus}
          onClick={addToCart}
          className="hidden min-h-10 w-full px-3 text-xs sm:inline-flex"
        >{product.stock === 0 ? t('homeShopOutOfStock') : added ? t('homeShopAdded') : t('homeShopAddToCart')}</Button>
        <span className="sr-only" aria-live="polite" aria-atomic="true">{statusMessage}</span>
      </div>
    </div>
  </Card>;
}

function ProductImage({ product }: { product: ProductPublicDTO }) {
  const source = product.images[0];
  const [failedSource, setFailedSource] = useState<string | null>(null);

  if (source && failedSource !== source) return <div className="aspect-[4/3] w-full shrink-0 overflow-hidden bg-mist-100">
    <img src={source} alt={product.name} width={512} height={384} loading="lazy" onError={() => setFailedSource(source)} className="block h-full w-full object-contain" />
  </div>;

  return <div className="grid aspect-square place-items-center overflow-hidden bg-mist-100 p-4" role="img" aria-label={product.name}>
    <ProductIllustration category={product.category} />
  </div>;
}

function ProductIllustration({ category }: { category: ProductCategory }) {
  return <svg viewBox="0 0 300 300" width={800} height={800} aria-hidden="true" className={`h-full w-full max-h-64 ${productCategoryDotClasses[category]}`}>
    <ellipse cx="150" cy="255" rx="75" ry="12" className="fill-ink-900/10" />
    {category === 'containers' && <g>
      <rect x="82" y="86" width="136" height="155" rx="19" className="fill-current" />
      <path d="M75 82h150l-8-24a10 10 0 0 0-10-7H93a10 10 0 0 0-10 7z" className="fill-current" />
      <rect x="119" y="73" width="62" height="9" rx="4" className="fill-ink-900/15" />
      <path d="M150 115l28 48h-56z" className="fill-ink-900" />
      <path d="M150 130v16m0 8v1" className="fill-none stroke-signal-500" strokeWidth="5" strokeLinecap="round" />
      <path d="M103 205h94" className="fill-none stroke-white/40" strokeWidth="3" strokeLinecap="round" />
    </g>}
    {category === 'bags' && <g>
      <path d="M91 109c7-16 22-24 43-19 17-16 50-13 64 5 19 0 31 13 31 31v102a14 14 0 0 1-14 14H91a14 14 0 0 1-14-14V126c0-8 5-14 14-17z" className="fill-current" />
      <path d="M110 108c8-14 22-21 37-18m31 2c16-3 30 3 38 16" className="fill-none stroke-white/40" strokeWidth="5" strokeLinecap="round" />
      <circle cx="150" cy="164" r="34" className="fill-white/90" />
      <path d="M150 139v50m-25-25h50m-42-17 34 34m0-34-34 34" className="fill-none stroke-current" strokeWidth="5" strokeLinecap="round" />
    </g>}
    {category === 'labels' && <g>
      <g transform="rotate(-10 144 150)">
        <rect x="54" y="83" width="176" height="142" rx="18" className="fill-white" />
        <rect x="72" y="99" width="140" height="110" rx="12" className="fill-current" />
        <path d="M142 117l31 55h-62z" className="fill-ink-900" />
        <path d="M142 132v18m0 9v1" className="fill-none stroke-signal-500" strokeWidth="5" strokeLinecap="round" />
      </g>
      <g transform="rotate(9 187 176)">
        <rect x="150" y="145" width="94" height="74" rx="13" className="fill-white" />
        <path d="M170 183h54" className="fill-none stroke-current" strokeWidth="5" strokeLinecap="round" />
        <path d="M170 198h35" className="fill-none stroke-mist-100" strokeWidth="5" strokeLinecap="round" />
      </g>
    </g>}
    {!['containers', 'bags', 'labels'].includes(category) && <g>
      <rect x="72" y="72" width="156" height="170" rx="20" className="fill-white stroke-current" strokeWidth="8" />
      <path d="M104 115h92m-92 28h92m-92 28h62" className="fill-none stroke-current" strokeWidth="7" strokeLinecap="round" />
      <circle cx="150" cy="215" r="9" className="fill-current" />
    </g>}
  </svg>;
}

function ProductSkeletons() {
  return <div role="status" aria-label={t('homeShopLoading')} aria-busy="true" className="grid gap-4 min-[560px]:grid-cols-3">
    {Array.from({ length: 3 }, (_, index) => <div key={index} className="overflow-hidden rounded-3xl border border-mist-100 bg-white p-3 shadow-sm sm:p-4">
      <Skeleton className="aspect-square w-full rounded-2xl" /><Skeleton shape="text" className="mt-4 w-2/3" />
      <Skeleton shape="text" className="mt-3 h-10 w-full" /><Skeleton shape="text" className="mt-3 w-1/2" /><Skeleton shape="text" className="mt-5 h-10 w-full rounded-full" />
    </div>)}
  </div>;
}

function RetryPanel({ message, onRetry }: { message: string; onRetry: () => void }) {
  return <div role="alert" className="grid justify-items-center gap-4 rounded-3xl border border-mist-100 bg-white px-6 py-10 text-center">
    <p className="max-w-md text-sm leading-6 text-slate-500">{message}</p>
    <Button type="button" variant="outline" trailingIcon={faRotateRight} onClick={onRetry}>{t('homeRetry')}</Button>
  </div>;
}

function FeatureTile({ icon, tone }: { icon: IconProp; tone: 'teal' | 'signal' }) {
  return <div aria-hidden="true" className={`public-icon-tile grid h-16 w-16 place-items-center rounded-2xl shadow-sm ${tone === 'signal' ? 'bg-signal-500 text-ink-900' : 'bg-teal-700 text-white'}`}>
    <FontAwesomeIcon icon={icon} className="text-xl" />
  </div>;
}

export function PartnersSection({ partners = partnerData }: { partners?: Partner[] }) {
  const approvedPartners = partners.filter((partner) => partner.approved);
  if (approvedPartners.length === 0) return null;

  return <section id="partners" aria-label={t('claim_homePartnersEyebrow')} className="bg-white py-14 sm:py-16">
    <Container>
      <Eyebrow className="mb-6 text-center">{t('claim_homePartnersEyebrow')}</Eyebrow>
      <ul className="grid grid-cols-2 overflow-hidden rounded-2xl border border-mist-100 sm:grid-cols-3 lg:grid-cols-5">
        {approvedPartners.map((partner, index) => <li key={`${partner.name}-${index}`} className="flex min-h-20 items-center justify-center border-b border-r border-mist-100 px-4 py-5 last:border-r-0 sm:min-h-24">
          {partner.url
            ? <a href={partner.url} className="grid min-h-10 place-items-center rounded text-center text-sm font-semibold text-slate-500 transition-colors hover:text-ink-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500">{partner.logoUrl ? <img src={partner.logoUrl} alt={partner.name} width={160} height={48} loading="lazy" decoding="async" className="max-h-12 max-w-full object-contain" /> : partner.name}</a>
            : partner.logoUrl
              ? <img src={partner.logoUrl} alt={partner.name} width={160} height={48} loading="lazy" decoding="async" className="max-h-12 max-w-full object-contain" />
              : <span className="text-center text-sm font-semibold text-slate-500">{partner.name}</span>}
        </li>)}
      </ul>
    </Container>
  </section>;
}

export interface CtaSectionProps {
  sectionId?: string;
  headingId?: string;
  backgroundImage?: string;
  eyebrowKey?: TranslationKey;
  headingKey?: TranslationKey;
  lineKey?: TranslationKey | null;
  primaryLabelKey?: TranslationKey;
  primaryTo?: string;
  primaryTrailingIcon?: IconProp;
  secondaryLabelKey?: TranslationKey | null;
  secondaryTo?: string;
  tone?: 'dark' | 'light';
}

export function CtaSection({
  sectionId = 'cta',
  headingId = 'home-cta-heading',
  backgroundImage,
  eyebrowKey = 'homeCtaEyebrow',
  headingKey = 'homeCtaHeading',
  lineKey = 'homeCtaLine',
  primaryLabelKey = 'navGetStarted',
  primaryTo = '/register',
  primaryTrailingIcon,
  secondaryLabelKey = 'homeCtaViewPackages',
  secondaryTo = '/packages',
  tone = 'dark',
}: CtaSectionProps = {}) {
  if (backgroundImage) return <section id={sectionId} aria-labelledby={headingId} className="bg-white px-5 py-10 sm:py-14">
    <Container>
      <div data-testid="packages-photo-cta" className="relative isolate flex min-h-[240px] items-center overflow-hidden rounded-3xl bg-ink-900 sm:min-h-[280px] lg:min-h-[320px]">
        <img src={backgroundImage} alt="" aria-hidden="true" width={1920} height={1080} loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover object-center" />
        <div aria-hidden="true" className="absolute inset-0 bg-ink-900/60" />
        <Reveal className="relative z-10" ><Container className="grid justify-items-start py-10 sm:py-12 lg:py-14">
          <Eyebrow className="text-signal-500">{t(eyebrowKey)}</Eyebrow>
          <h2 id={headingId} className="mt-2 max-w-[640px] text-left font-display text-[clamp(1.75rem,3.2vw,2.5rem)] font-semibold leading-[1.05] tracking-[-0.04em] text-white">{t(headingKey)}</h2>
          {lineKey && <p className="mt-3 text-xs text-teal-300 sm:text-sm">{t(lineKey)}</p>}
          <div className="mt-5 flex flex-wrap items-center justify-start gap-3">
            <PressScale><Button to={primaryTo} size="md" variant="primary" trailingIcon={primaryTrailingIcon} className="text-ink-900">{t(primaryLabelKey)}</Button></PressScale>
            {secondaryLabelKey && <Button to={secondaryTo} size="md" variant="outline" className="border-white/50 text-white hover:bg-white/10">{t(secondaryLabelKey)}</Button>}
          </div>
        </Container></Reveal>
      </div>
    </Container>
  </section>;

  const light = tone === 'light';
  return <section id={sectionId} aria-labelledby={headingId} className={`relative isolate overflow-hidden px-5 py-14 text-center lg:py-20 ${light ? 'bg-[radial-gradient(circle_at_15%_25%,rgba(41,188,177,0.14),transparent_35%),linear-gradient(135deg,#eef8f5,#f8fbf4)] text-ink-900' : 'bg-ink-900 text-white'}`}>
    <LogoMark aria-hidden="true" className={`pointer-events-none absolute -bottom-20 -right-20 hidden h-[22.5rem] w-[22.5rem] sm:block sm:-bottom-24 sm:-right-24 ${light ? 'opacity-[0.12]' : 'brightness-0 invert opacity-25'}`} />
    <Reveal className="relative z-10"><Container className="grid justify-items-center">
      <Eyebrow className={light ? 'text-teal-700' : 'text-signal-500'}>{t(eyebrowKey)}</Eyebrow>
      <h2 id={headingId} className={`mt-2 max-w-[640px] font-display text-[clamp(1.75rem,3.2vw,2.5rem)] font-semibold leading-[1.05] tracking-[-0.04em] ${light ? 'text-ink-900' : 'text-white'}`}>{t(headingKey)}</h2>
      {lineKey && <p className={`mt-3 text-xs sm:text-sm ${light ? 'text-teal-700' : 'text-teal-300'}`}>{t(lineKey)}</p>}
      <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
        <PressScale><Button to={primaryTo} size="md" variant="primary" trailingIcon={primaryTrailingIcon} className="text-ink-900">{t(primaryLabelKey)}</Button></PressScale>
        {secondaryLabelKey && <Button to={secondaryTo} size="md" variant="outline" className={light ? 'border-teal-700/35 text-ink-900 hover:bg-white' : 'border-white/50 text-white hover:bg-white/10'}>{t(secondaryLabelKey)}</Button>}
      </div>
    </Container></Reveal>
  </section>;
}
