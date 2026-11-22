import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import type { IconProp } from '@fortawesome/fontawesome-svg-core';
import { faArrowRight, faBagShopping, faBoxOpen, faCheck, faPlus, faRotateRight, faTruck, faWeightHanging } from '@fortawesome/free-solid-svg-icons';
import { weekdayLabels, type ProductCategory, type WasteType } from '@medwaste/shared';
import type { PackageDTO, ProductPublicDTO } from '@medwaste/shared';
import { partners as partnerData, type Partner } from '../../content/partners';
import { useFeaturedProducts, usePackages } from '../../hooks';
import { cartStore } from '../../lib/cart';
import { formatMoney, pluralize } from '../../lib/format';
import { t, type TranslationKey } from '../../lib/i18n';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Container } from '../../components/ui/Container';
import { EmptyState } from '../../components/ui/EmptyState';
import { Eyebrow } from '../../components/ui/Eyebrow';
import { Skeleton } from '../../components/ui/Skeleton';
import { LogoMark } from '../../components/brand/LogoMark';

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

  return <section id="packages" aria-labelledby="home-packages-heading" className="scroll-mt-20 bg-white py-16 sm:py-20 lg:py-28">
    <Container>
      <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,0.78fr)_minmax(0,1.22fr)] lg:gap-12 xl:gap-16">
        <div className="max-w-xl">
          <FeatureTile icon={faTruck} tone="teal" />
          <Eyebrow className="mt-5">{t('homePackagesEyebrow')}</Eyebrow>
          <h2 id="home-packages-heading" className="mt-3 max-w-lg font-display text-[clamp(2.4rem,4vw,3.5rem)] font-semibold leading-[0.98] tracking-[-0.045em] text-ink-900">{t('homePackagesTitle')}</h2>
          <p className="mt-5 max-w-lg text-sm leading-6 text-slate-500 sm:text-base sm:leading-7">{t('homePackagesDescription')}</p>
          <Button to="/packages" variant="secondary" trailingIcon={faArrowRight} className="mt-7">{t('homePackagesViewAll')}</Button>
        </div>

        <div className="min-w-0">
          {isLoading && <PackageSkeletons />}
          {isError && <RetryPanel message={t('homePackagesError')} onRetry={() => { void refetch(); }} />}
          {!isLoading && !isError && sortedPackages.length === 0 && <EmptyState icon={faBoxOpen} title={t('homePackagesEmptyTitle')} description={t('homePackagesEmptyDescription')} />}
          {!isLoading && !isError && sortedPackages.length > 0 && <>
            <div className="grid items-center gap-4 min-[560px]:grid-cols-3">
              {sortedPackages.map((plan) => <PackageCard key={plan.code} plan={plan} />)}
            </div>
            <div className="mt-6 text-center min-[560px]:text-right">
              <Link to="/contact?topic=custom" className="inline-flex items-center gap-2 rounded px-2 py-2 text-xs font-semibold text-teal-700 transition-colors hover:text-ink-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500">{t('homePackagesCustomPlan')}<FontAwesomeIcon aria-hidden="true" icon={faArrowRight} /></Link>
            </div>
          </>}
        </div>
      </div>
    </Container>
  </section>;
}

function PackageCard({ plan }: { plan: PackageDTO }) {
  const days = weekdayLabels();
  const selectedDays = new Set(Array.from(
    { length: Math.min(days.length, plan.pickupsPerWeek) },
    (_, index) => Math.floor(index * days.length / plan.pickupsPerWeek),
  ));
  const audience = plan.audience ?? plan.name;
  const cardClasses = plan.isPopular
    ? 'relative z-10 flex h-full min-h-[23rem] -translate-y-0 flex-col rounded-3xl bg-ink-900 p-5 text-white shadow-xl ring-1 ring-ink-900/5 transition-transform hover:-translate-y-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500 sm:p-5 lg:-translate-y-5 lg:p-6 motion-reduce:transition-none'
    : 'flex h-full min-h-[20rem] flex-col rounded-3xl border border-mist-100 bg-white p-5 text-ink-900 shadow-sm transition-shadow hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500 sm:p-5 lg:p-6 motion-reduce:transition-none';

  return <Link
    to={`/packages?plan=${encodeURIComponent(plan.code)}`}
    aria-label={t('homePackagesChoosePlanFor').replace('{plan}', plan.name)}
    data-testid="package-card"
    data-plan-code={plan.code}
    className={cardClasses}
  >
    <div className="flex min-h-8 items-start justify-between gap-2">
      <p className={`font-mono text-[9px] font-medium uppercase tracking-[0.18em] ${plan.isPopular ? 'text-mist-100' : 'text-teal-700'}`}>{audience}</p>
      {plan.isPopular && <span className="shrink-0 rounded-full bg-signal-500 px-2.5 py-1 font-mono text-[8px] font-semibold uppercase tracking-[0.12em] text-ink-900">{t('homePackagesPopular')}</span>}
    </div>

    <h3 className="mt-3 font-display text-xl font-semibold leading-[1.02] tracking-[-0.025em] sm:text-[1.35rem]">
      {pluralize(plan.pickupsPerWeek, t('homePackagesPickupSingular'), t('homePackagesPickupPlural'))}<span className="block">/ {t('homePackagesWeek')}</span>
    </h3>

    <div className="mt-5" role="group" aria-label={t('homePackagesIllustrativeDays')} data-testid="package-weekday-row">
      <div className="grid grid-cols-7 gap-1.5">
        {days.map((day, index) => <span key={`${day}-${index}`} className="grid justify-items-center gap-1" data-testid="package-weekday" data-day-index={index}>
          <span
            aria-hidden="true"
            data-testid="package-day-dot"
            data-selected={selectedDays.has(index)}
            className={`h-3.5 w-3.5 rounded-full border ${selectedDays.has(index)
              ? plan.isPopular ? 'border-signal-500 bg-signal-500 ring-2 ring-signal-500/20' : 'border-teal-500 bg-teal-500 ring-2 ring-teal-500/15'
              : plan.isPopular ? 'border-white/25 bg-transparent' : 'border-mist-100 bg-white'}`}
          />
          <span className={`font-mono text-[8px] uppercase ${plan.isPopular ? 'text-mist-100' : 'text-slate-500'}`} data-testid="package-weekday-label">{day}</span>
        </span>)}
      </div>
    </div>

    <p className={`mt-5 flex items-center gap-2 text-xs ${plan.isPopular ? 'text-mist-100' : 'text-slate-500'}`}>
      <FontAwesomeIcon icon={faWeightHanging} aria-hidden="true" className={plan.isPopular ? 'text-signal-500' : 'text-teal-500'} />
      <span>{t('homePackagesUpTo')} <strong className={plan.isPopular ? 'font-semibold text-white' : 'font-semibold text-ink-900'}>{new Intl.NumberFormat('en-EG').format(plan.includedKgPerMonth)} {t('homePackagesKgPerMonth')}</strong></span>
    </p>

    <div className={`mt-auto border-t pt-4 ${plan.isPopular ? 'mt-5 border-white/15' : 'mt-5 border-mist-100'}`}>
      <p className="font-display text-[1.6rem] font-semibold leading-none tracking-[-0.04em]">{formatMoney(plan.priceMonthly)}</p>
      <p className={`mt-1.5 text-[10px] ${plan.isPopular ? 'text-mist-100' : 'text-slate-500'}`}>{t('homePackagesPerMonth')}</p>
      {plan.isPopular && <span aria-hidden="true" className="mt-5 inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-full bg-signal-500 px-4 text-xs font-semibold text-ink-900 shadow-sm">{t('homePackagesChoosePlan')}<FontAwesomeIcon icon={faArrowRight} /></span>}
    </div>
  </Link>;
}

function PackageSkeletons() {
  return <div role="status" aria-label={t('homePackagesLoading')} aria-busy="true" className="grid gap-4 min-[560px]:grid-cols-3">
    {Array.from({ length: 3 }, (_, index) => <div key={index} className="grid min-h-[20rem] content-start gap-5 rounded-3xl border border-mist-100 bg-white p-5 shadow-sm">
      <Skeleton shape="text" className="w-2/3" /><Skeleton shape="text" className="h-12 w-full" />
      <div className="flex gap-2"><Skeleton shape="circle" className="h-4 w-4" /><Skeleton shape="circle" className="h-4 w-4" /><Skeleton shape="circle" className="h-4 w-4" /><Skeleton shape="circle" className="h-4 w-4" /></div>
      <Skeleton shape="text" className="w-3/4" /><Skeleton shape="text" className="mt-4 h-10 w-2/3" />
    </div>)}
  </div>;
}

export function ShopSection() {
  const { data, isLoading, isError, refetch } = useFeaturedProducts();
  const featuredProducts = data ?? [];

  return <section id="shop" aria-labelledby="home-shop-heading" className="scroll-mt-20 bg-white-50 py-16 sm:py-20 lg:py-28">
    <Container>
      <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.75fr)] lg:gap-12 xl:gap-16">
        <div className="min-w-0">
          {isLoading && <ProductSkeletons />}
          {isError && <RetryPanel message={t('homeShopError')} onRetry={() => { void refetch(); }} />}
          {!isLoading && !isError && featuredProducts.length === 0 && <EmptyState icon={faBoxOpen} title={t('homeShopEmptyTitle')} description={t('homeShopEmptyDescription')} />}
          {!isLoading && !isError && featuredProducts.length > 0 && <div className="grid items-stretch gap-4 min-[560px]:grid-cols-3">
            {featuredProducts.map((product) => <ProductCard key={product.sku} product={product} />)}
          </div>}
        </div>

        <div className="max-w-xl lg:justify-self-end">
          <FeatureTile icon={faBagShopping} tone="signal" />
          <Eyebrow className="mt-5">{t('claim_homeShopCertifiedSupplies')}</Eyebrow>
          <h2 id="home-shop-heading" className="mt-3 max-w-lg font-display text-[clamp(2.4rem,4vw,3.5rem)] font-semibold leading-[0.98] tracking-[-0.045em] text-ink-900">{t('homeShopTitle')}</h2>
          <p className="mt-5 max-w-lg text-sm leading-6 text-slate-500 sm:text-base sm:leading-7">{t('claim_homeShopMinistryCompliant')} {t('homeShopDescriptionMiddle')} {t('claim_homeShop48HourDelivery')}</p>
          <Button to="/shop" variant="secondary" trailingIcon={faArrowRight} className="mt-7">{t('homeShopViewAll')}</Button>
        </div>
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
    setAdded(true);
    setStatusMessage(t('homeShopAdded'));
    if (timerId.current) clearTimeout(timerId.current);
    timerId.current = setTimeout(() => {
      setAdded(false);
      setStatusMessage('');
      timerId.current = null;
    }, 1500);
  };

  return <Card data-testid="product-card" data-product-sku={product.sku} className="flex h-full min-w-0 flex-col overflow-hidden rounded-3xl shadow-sm">
    <ProductImage product={product} />
    <div className="flex flex-1 flex-col p-4 sm:p-5">
      <div className="flex items-center gap-2">
        <span data-testid="product-waste-dot" aria-hidden="true" className={`h-1.5 w-1.5 shrink-0 rounded-full ${firstWasteType ? wasteDotClasses[firstWasteType] : 'bg-slate-500'}`} />
        <p className="font-mono text-[8px] font-medium uppercase tracking-[0.16em] text-slate-500">{t(categoryLabels[product.category])}</p>
      </div>
      <h3 className="mt-3 min-h-12 font-display text-base font-semibold leading-[1.2] text-ink-900 sm:text-lg">{product.name}</h3>
      <p className="mt-3 font-mono text-xs font-semibold text-ink-900">{formatMoney(product.price)}</p>
      <div className="mt-auto pt-5">
        <Button
          type="button"
          variant={added ? 'secondary' : 'outline'}
          size="sm"
          disabled={product.stock === 0}
          leadingIcon={product.stock === 0 ? undefined : added ? faCheck : faPlus}
          onClick={addToCart}
          className="min-h-10 w-full px-3 text-xs"
        >{product.stock === 0 ? t('homeShopOutOfStock') : added ? t('homeShopAdded') : t('homeShopAddToCart')}</Button>
        <span className="sr-only" aria-live="polite" aria-atomic="true">{statusMessage}</span>
      </div>
    </div>
  </Card>;
}

function ProductImage({ product }: { product: ProductPublicDTO }) {
  const source = product.images[0];
  const [failedSource, setFailedSource] = useState<string | null>(null);

  if (source && failedSource !== source) return <div className="aspect-square overflow-hidden bg-mist-100 p-3 sm:p-4">
    <img src={source} alt={product.name} width={800} height={800} loading="lazy" onError={() => setFailedSource(source)} className="h-full w-full object-contain" />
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
  return <div aria-hidden="true" className={`grid h-16 w-16 place-items-center rounded-2xl shadow-sm ${tone === 'signal' ? 'bg-signal-500 text-ink-900' : 'bg-teal-700 text-white'}`}>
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

export function CtaSection() {
  return <section id="cta" aria-labelledby="home-cta-heading" className="relative isolate overflow-hidden bg-ink-900 px-5 py-24 text-center text-white sm:py-28 lg:py-32">
    <LogoMark aria-hidden="true" className="pointer-events-none absolute -bottom-28 -right-28 h-[30rem] w-[30rem] text-white/[0.035] sm:-bottom-36 sm:-right-32 sm:h-[42rem] sm:w-[42rem]" />
    <Container className="relative z-10 grid justify-items-center">
      <Eyebrow className="text-signal-500">{t('homeCtaEyebrow')}</Eyebrow>
      <h2 id="home-cta-heading" className="mt-4 max-w-4xl font-display text-[clamp(2.35rem,5vw,4.5rem)] font-semibold leading-[0.98] tracking-[-0.045em] text-white">{t('homeCtaHeading')}</h2>
      <p className="mt-5 text-sm text-teal-300 sm:text-base">{t('homeCtaLine')}</p>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <Button to="/register" variant="primary" className="text-ink-900">{t('navGetStarted')}</Button>
        <Button to="/packages" variant="outline" className="border-white/50 text-white hover:bg-white/10">{t('homeCtaViewPackages')}</Button>
      </div>
    </Container>
  </section>;
}
