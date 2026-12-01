import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faArrowLeft, faArrowRight, faBox, faCheck, faCircleExclamation, faLayerGroup, faPlus, faTag, faTruck, faXmark } from '@fortawesome/free-solid-svg-icons';
import type { ProductCategory, WasteType, ProductPublicDTO } from '@medwaste/shared';
import { WASTE_TYPES } from '@medwaste/shared';
import { getProductsForWasteType } from '../../content/products';
import { useProducts, useWasteTypes } from '../../hooks';
import { cartStore, openCartDrawer } from '../../lib/cart';
import { formatMoney } from '../../lib/format';
import { t, type TranslationKey } from '../../lib/i18n';
import { Button } from '../../components/ui/Button';
import { Container } from '../../components/ui/Container';
import { EmptyState } from '../../components/ui/EmptyState';
import { Skeleton } from '../../components/ui/Skeleton';
import type { WasteTypeDTO } from '@medwaste/shared';

const wastePresentation: Record<WasteType, {
  nameKey: TranslationKey;
  headingSize: string;
  border: string;
  tint: string;
  ink: string;
  accent: { border: string; text: string; background: string };
}> = {
  infectious: { nameKey: 'wasteGuideInfectious', headingSize: 'text-[clamp(3rem,9vw,7.5rem)]', border: 'border-waste-infectious', tint: 'bg-waste-infectious/20', ink: 'text-waste-infectious', accent: { border: 'border-waste-infectious', text: 'text-waste-infectious', background: 'bg-waste-infectious/10' } },
  sharps: { nameKey: 'wasteGuideSharps', headingSize: 'text-[clamp(3rem,9vw,7.5rem)]', border: 'border-waste-sharps', tint: 'bg-waste-sharps/20', ink: 'text-waste-sharps', accent: { border: 'border-waste-sharps', text: 'text-waste-sharps', background: 'bg-waste-sharps/10' } },
  pathological: { nameKey: 'wasteGuidePathological', headingSize: 'text-[clamp(2.5rem,6vw,5rem)]', border: 'border-waste-pathological', tint: 'bg-waste-pathological/20', ink: 'text-waste-pathological', accent: { border: 'border-waste-pathological', text: 'text-waste-pathological', background: 'bg-waste-pathological/10' } },
  pharmaceutical: { nameKey: 'wasteGuidePharmaceutical', headingSize: 'text-[clamp(2.5rem,6vw,5rem)]', border: 'border-waste-pharmaceutical', tint: 'bg-waste-pharmaceutical/20', ink: 'text-waste-pharmaceutical', accent: { border: 'border-waste-pharmaceutical', text: 'text-waste-pharmaceutical', background: 'bg-waste-pharmaceutical/10' } },
  chemical: { nameKey: 'wasteGuideChemical', headingSize: 'text-[clamp(3rem,9vw,7.5rem)]', border: 'border-waste-chemical', tint: 'bg-waste-chemical/20', ink: 'text-waste-chemical', accent: { border: 'border-waste-chemical', text: 'text-waste-chemical', background: 'bg-waste-chemical/10' } },
  general: { nameKey: 'wasteGuideGeneral', headingSize: 'text-[clamp(3rem,9vw,7.5rem)]', border: 'border-waste-general', tint: 'bg-waste-general/20', ink: 'text-waste-general', accent: { border: 'border-waste-general', text: 'text-waste-general', background: 'bg-waste-general/10' } },
};

const riskLabels: Record<WasteTypeDTO['risk'], TranslationKey> = {
  high: 'riskHigh',
  medium: 'riskMedium',
  low: 'riskLow',
};

const categoryImage: Record<WasteType, string> = {
  infectious: '/waste-guide/infectious.jpg',
  sharps: '/waste-guide/sharps.jpg',
  pathological: '/waste-guide/pathological.jpg',
  pharmaceutical: '/waste-guide/pharmaceutical.jpg',
  chemical: '/waste-guide/chemical.jpg',
  general: '/waste-guide/general.jpg',
};

const stepIcons = [faLayerGroup, faBox, faTag, faTruck];
const wasteTypeSteps: Record<WasteType, readonly [TranslationKey, TranslationKey, TranslationKey, TranslationKey]> = {
  infectious: ['wasteGuideDetailStepSort', 'wasteGuideDetailStepInfectiousClose', 'wasteGuideDetailStepInfectiousAvoidCompression', 'wasteGuideDetailStepPickup'],
  sharps: ['wasteGuideDetailStepSort', 'wasteGuideDetailStepSealSharps', 'wasteGuideDetailStepLabel', 'wasteGuideDetailStepPickup'],
  pathological: ['wasteGuideDetailStepPathologicalSeparate', 'wasteGuideDetailStepPathologicalSeal', 'wasteGuideDetailStepLabel', 'wasteGuideDetailStepPickup'],
  pharmaceutical: ['wasteGuideDetailStepPharmaceuticalSeparate', 'wasteGuideDetailStepClose', 'wasteGuideDetailStepLabel', 'wasteGuideDetailStepPickup'],
  chemical: ['wasteGuideDetailStepChemicalSeparate', 'wasteGuideDetailStepChemicalNoMix', 'wasteGuideDetailStepClose', 'wasteGuideDetailStepPickup'],
  general: ['wasteGuideDetailStepGeneralSort', 'wasteGuideDetailStepGeneralSeparate', 'wasteGuideDetailStepGeneralBin', 'wasteGuideDetailStepPickup'],
};

export function WasteTypePage() {
  const { key } = useParams();
  const { data: wasteTypes, isLoading, isError, refetch } = useWasteTypes();
  const wasteType = wasteTypes?.find((item) => item.key === key);

  if (isLoading) return <WasteTypeLoading />;
  if (isError) return <div role="alert" className="grid min-h-[45vh] content-center justify-items-center gap-4 px-5 py-14 text-center"><p className="max-w-md text-sm leading-6 text-slate-500">{t('homeWasteGuideError')}</p><Button type="button" variant="outline" onClick={() => { void refetch(); }}>{t('homeRetry')}</Button></div>;
  if (!wasteType) return <section className="grid min-h-[55vh] content-center justify-items-center gap-4 px-5 py-14 text-center"><h1 className="font-display text-4xl font-semibold text-ink-900">{t('notFoundTitle')}</h1><Link className="rounded px-2 py-1 text-sm font-semibold text-teal-700 underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500" to="/waste-guide">{t('navWasteGuide')}</Link></section>;

  const presentation = wastePresentation[wasteType.key];
  const index = WASTE_TYPES.indexOf(wasteType.key) + 1;
  const safeExamples = wasteType.goesHere ?? [wasteType.description];
  const neverHere = wasteType.neverHere ?? [t('wasteGuideDetailOtherStreams')];
  const handlingSteps = wasteType.handling.split(/\r?\n/).filter((step) => step.trim().length > 0);

  return <div className="overflow-x-clip bg-white text-ink-900">
    <section aria-labelledby="waste-type-title" className={`relative isolate min-h-[500px] overflow-hidden border-b-4 ${presentation.border} bg-ink-900 text-white sm:min-h-[540px] lg:min-h-[490px]`}>
      <img src={categoryImage[wasteType.key]} alt="" aria-hidden="true" width={382} height={512} fetchPriority="high" className="absolute inset-0 -z-20 h-full w-full object-cover object-center" />
      <div aria-hidden="true" className={`absolute inset-0 -z-10 ${presentation.tint}`} />
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-r from-ink-900/95 via-ink-900/75 to-ink-900/50" />
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-t from-ink-900/55 via-transparent to-ink-900/15" />
      <div aria-hidden="true" className="pointer-events-none absolute -right-28 -top-28 h-[32rem] w-[32rem] rounded-full border-[40px] border-white/[0.06]" />
      <div aria-hidden="true" className="pointer-events-none absolute -bottom-44 left-1/3 h-80 w-80 rounded-full border border-white/15" />
      <Container className="grid grid-cols-1 min-h-[500px] content-between gap-8 py-10 sm:min-h-[540px] sm:py-12 lg:min-h-[490px] lg:grid-cols-[1.1fr_0.9fr] lg:items-center lg:py-14">
        <div className="relative z-10 min-w-0 max-w-2xl">
          <div className="flex max-w-full flex-wrap items-center gap-x-3 gap-y-2">
            <Link to="/waste-guide" className="inline-flex max-w-full items-center gap-2 rounded py-1 font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-white/80 transition-colors hover:text-signal-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500">
              <FontAwesomeIcon aria-hidden="true" icon={faArrowLeft} />
              {t('wasteGuideDetailBreadcrumb')}
              <span aria-hidden="true">/</span>
              {t('wasteGuideDetailPosition').replace('{current}', String(index).padStart(2, '0')).replace('{total}', String(WASTE_TYPES.length).padStart(2, '0'))}
            </Link>
            <span data-testid="waste-risk-badge" className="inline-flex shrink-0 items-center gap-2 rounded-full bg-white px-3 py-1 font-mono text-[9px] font-semibold uppercase tracking-[0.14em] text-waste-infectious">
            <FontAwesomeIcon aria-hidden="true" icon={faCircleExclamation} />
            {t(riskLabels[wasteType.risk])}
            </span>
          </div>
          <h1 id="waste-type-title" className={`mt-4 max-w-full whitespace-nowrap font-display ${presentation.headingSize} font-semibold leading-[0.88] tracking-[-0.065em] text-white`}>{t(presentation.nameKey)}</h1>
          <p className="mt-4 w-full max-w-xl text-sm leading-6 text-white/80 sm:text-base sm:leading-7">{wasteType.description}</p>
        </div>
        <div data-testid="waste-container-illustration" className="group relative flex h-56 items-center justify-center sm:h-64 lg:h-[300px] lg:translate-x-8">
          <div aria-hidden="true" className="absolute h-56 w-56 rounded-full border border-white/25 bg-white/[0.04] shadow-[0_0_80px_rgba(255,255,255,0.1)] transition-[transform,box-shadow] duration-500 group-hover:scale-110 group-hover:shadow-[0_0_100px_rgba(255,255,255,0.2)] motion-reduce:transition-none sm:h-64 sm:w-64" />
          <WasteContainerIllustration wasteType={wasteType} className={presentation.ink} />
        </div>
      </Container>
    </section>

    <section aria-label={t('wasteGuideDetailSafeExamples')} className="bg-[radial-gradient(circle_at_10%_10%,rgba(45,131,130,0.08),transparent_30%),linear-gradient(180deg,#ffffff,#f7faf8)] py-10 sm:py-14 lg:py-16">
      <Container>
        <div className="mb-5 flex justify-end">
          <Button to="/register" variant="primary" size="sm" leadingIcon={faTruck} className="shadow-lg shadow-ink-900/10">{t('wasteGuideDetailSchedule')}</Button>
        </div>
        <div className="grid gap-10 md:grid-cols-2 md:gap-12">
          <ExampleList title={t('wasteGuideDetailGoesHere')} items={safeExamples} accent={presentation.accent} />
          <ExampleList title={t('wasteGuideDetailNeverHere')} items={neverHere} />
        </div>
        <div className="mt-8 rounded-3xl border border-teal-700/15 bg-white/85 p-5 shadow-[0_18px_40px_rgba(10,60,56,0.06)] sm:p-7">
          <h2 className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-teal-700">{t('wasteGuideDetailHandling')}</h2>
          <ul className="mt-3 grid gap-2 text-sm leading-6 text-slate-600">
            {handlingSteps.map((step) => <li key={step} className="flex gap-3"><span aria-hidden="true" className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-teal-700" /><span>{step}</span></li>)}
          </ul>
          {wasteType.note && <p className="mt-4 text-sm leading-6 text-slate-600"><span className="font-semibold text-ink-900">{t('wasteGuideDetailNote')}:</span> {wasteType.note}</p>}
          <p className="mt-3 text-sm leading-6 text-slate-600"><span className="font-semibold text-ink-900">{t('wasteGuideDetailContainer')}:</span> {wasteType.containerLabel}</p>
        </div>
      </Container>
    </section>

    <section aria-labelledby="waste-type-steps-title" className="bg-[linear-gradient(135deg,#edf7f2,#f8faf8)] py-12 sm:py-16 lg:py-20">
      <Container>
        <h2 id="waste-type-steps-title" className="font-display text-3xl font-semibold leading-tight tracking-[-0.035em] text-ink-900 sm:text-4xl">{t('wasteGuideDetailStepsHeading')}</h2>
        <div className="relative mt-9">
          <div aria-hidden="true" className="absolute left-[12.5%] right-[12.5%] top-7 hidden border-t border-mist-100 lg:block" />
          <ol className="relative grid gap-8 sm:grid-cols-2 lg:grid-cols-4 lg:gap-4">
            {wasteTypeSteps[wasteType.key].map((stepKey, stepIndex) => <li key={`${wasteType.key}-${stepIndex}`} className="group relative z-10 grid justify-items-center gap-3 rounded-2xl border border-teal-700/10 bg-white/85 px-4 py-6 text-center shadow-sm transition-[transform,box-shadow] duration-300 hover:-translate-y-1 hover:shadow-xl motion-reduce:transform-none motion-reduce:transition-none">
              <span className={`grid h-14 w-14 place-items-center rounded-full text-lg shadow-sm transition-transform duration-300 group-hover:scale-110 motion-reduce:transform-none ${stepIndex === 3 ? 'bg-signal-500 text-ink-900' : 'bg-emerald-50 text-teal-700'}`}><FontAwesomeIcon aria-hidden="true" icon={stepIcons[stepIndex]!} /></span>
              <span className="font-mono text-[9px] font-medium text-slate-500">{String(stepIndex + 1).padStart(2, '0')}</span>
              <span className="font-display text-base font-semibold text-ink-900 sm:text-lg">{t(stepKey)}</span>
            </li>)}
          </ol>
        </div>
      </Container>
    </section>

    <RelatedSupplies wasteType={wasteType.key} />
    <div className="mx-auto max-w-[1200px] px-4 pb-10 sm:px-6 sm:pb-14">
      <p className="font-mono text-[9px] font-medium uppercase tracking-[0.13em] text-slate-500">{t('wasteGuideDetailInformationNote')}</p>
    </div>
  </div>;
}

function ExampleList({ title, items, accent }: { title: string; items: string[]; accent?: { border: string; text: string; background: string } }) {
  return <div className="group rounded-3xl border border-teal-700/15 bg-white p-5 shadow-sm transition-[transform,box-shadow,border-color] duration-300 hover:-translate-y-1 hover:border-teal-700/35 hover:shadow-xl motion-reduce:transform-none motion-reduce:transition-none sm:p-7">
    <h2 className={`border-b-4 pb-3 font-mono text-[10px] font-semibold uppercase tracking-[0.18em] ${accent ? `${accent.border} ${accent.text}` : 'border-waste-infectious text-waste-infectious'}`}>{title}</h2>
    <ul className="divide-y divide-mist-100">
      {items.map((item) => <li key={item} className="flex min-h-[56px] items-center gap-4 py-2.5">
        <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${accent ? `${accent.background} ${accent.text}` : 'border border-waste-infectious/30 text-waste-infectious'}`}><FontAwesomeIcon aria-hidden="true" icon={accent ? faCheck : faXmark} className="text-xs" /></span>
        <span className="font-display text-base font-semibold leading-6 text-ink-900 sm:text-lg">{item}</span>
      </li>)}
    </ul>
  </div>;
}

function WasteContainerIllustration({ wasteType, className }: { wasteType: WasteTypeDTO; className: string }) {
  return <svg viewBox="0 0 360 360" aria-hidden="true" className={`h-full w-full max-w-[250px] drop-shadow-2xl ${className}`}>
    <ellipse cx="180" cy="326" rx="112" ry="12" className="fill-ink-900/40" />
    <path d="M107 105h146l-12 184a20 20 0 0 1-20 19h-82a20 20 0 0 1-20-19z" className="fill-current" />
    <path d="M90 92a12 12 0 0 1 12-12h156a12 12 0 0 1 12 12v9a12 12 0 0 1-12 12H102a12 12 0 0 1-12-12z" className="fill-signal-500" />
    <path d="M154 80c0-16 12-29 26-29s26 13 26 29" className="fill-none stroke-signal-500" strokeWidth="11" strokeLinecap="round" />
    <path d="M151 88h58" className="fill-none stroke-ink-900" strokeWidth="7" strokeLinecap="round" />
    <path d="M109 147h142" className="fill-none stroke-white/50" strokeWidth="3" strokeDasharray="8 8" />
    <rect x="128" y="174" width="104" height="96" rx="16" className="fill-white-50" />
    <path d="m180 190 19 33h-38z" className="fill-signal-500" />
    <path d="M180 201v10m0 5v1" className="fill-none stroke-ink-900" strokeWidth="4" strokeLinecap="round" />
    <text x="180" y="250" textAnchor="middle" className="fill-ink-900 font-mono text-[8px] font-semibold uppercase tracking-[1.5px]">{t(wastePresentation[wasteType.key].nameKey)}</text>
  </svg>;
}

function RelatedSupplies({ wasteType }: { wasteType: WasteType }) {
  const { data, isLoading, isError, refetch } = useProducts();
  const products = getProductsForWasteType(data ?? [], wasteType);

  return <section aria-labelledby="waste-type-supplies-title" className="bg-white py-12 sm:py-16 lg:py-20">
    <Container>
      <div className="mb-7 flex items-end justify-between gap-4">
        <h2 id="waste-type-supplies-title" className="font-display text-3xl font-semibold leading-tight tracking-[-0.035em] text-ink-900 sm:text-4xl">{t('wasteGuideDetailSuppliesHeading')}</h2>
        <Link to="/shop" className="mb-1 inline-flex shrink-0 items-center gap-2 rounded px-2 py-1 font-mono text-[9px] font-semibold uppercase tracking-[0.12em] text-teal-700 transition-colors hover:text-ink-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500">{t('wasteGuideDetailAllSupplies')}<FontAwesomeIcon aria-hidden="true" icon={faArrowRight} /></Link>
      </div>
      {isLoading && <div role="status" aria-label={t('wasteGuideDetailLoading')} aria-busy="true" className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-4">{Array.from({ length: 3 }, (_, index) => <div key={index} className="rounded-2xl border border-mist-100 p-3"><Skeleton className="aspect-square w-full rounded-xl" /><Skeleton shape="text" className="mt-4 w-3/4" /><Skeleton shape="text" className="mt-3 w-1/3" /></div>)}</div>}
      {isError && <div role="alert" className="grid justify-items-center gap-4 rounded-2xl border border-mist-100 px-5 py-8 text-center"><p className="text-sm text-slate-500">{t('wasteGuideDetailError')}</p><Button type="button" variant="outline" onClick={() => { void refetch(); }}>{t('homeRetry')}</Button></div>}
      {!isLoading && !isError && products.length === 0 && <EmptyState title={t('wasteGuideDetailEmptyTitle')} description={t('wasteGuideDetailEmptyDescription')} />}
      {!isLoading && !isError && products.length > 0 && <div className="grid grid-cols-2 items-stretch gap-2 sm:gap-4 lg:grid-cols-3">{products.slice(0, 3).map((product) => <RelatedProductCard key={product.sku} product={product} />)}</div>}
    </Container>
  </section>;
}

function RelatedProductCard({ product }: { product: ProductPublicDTO }) {
  const [added, setAdded] = useState(false);
  const [status, setStatus] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [imageFailed, setImageFailed] = useState<string | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  const source = product.images[0] && !imageFailed ? product.images[0] : null;

  function addToCart() {
    cartStore.add(product.sku);
    openCartDrawer();
    setAdded(true);
    setStatus(t('wasteGuideDetailProductAdded'));
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => { setAdded(false); setStatus(''); timer.current = null; }, 1500);
  }

  return <article className="group flex h-full min-w-0 flex-col overflow-hidden rounded-2xl border border-mist-100 bg-white transition-shadow hover:shadow-md motion-reduce:transition-none">
    <Link to={`/shop/${product.slug}`} aria-label={`${t('shopViewProduct')}: ${product.name}`} className="aspect-[4/3] w-full shrink-0 overflow-hidden bg-white-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-signal-500">
      {source
        ? <img src={source} alt={product.name} width={512} height={384} loading="lazy" onError={() => setImageFailed(source)} className="block h-full w-full object-contain transition-transform duration-300 group-hover:scale-105 motion-reduce:transition-none" />
        : <ProductArtwork category={product.category} name={product.name} />}
    </Link>
    <div className="flex flex-1 items-center gap-1.5 p-2 sm:gap-3 sm:p-4">
      <div className="min-w-0 flex-1">
        <h3 className="line-clamp-2 font-display text-[11px] font-semibold leading-4 text-ink-900 sm:text-base sm:leading-5"><Link to={`/shop/${product.slug}`} className="rounded transition-colors hover:text-teal-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500">{product.name}</Link></h3>
        <p className="mt-1 font-mono text-[9px] font-semibold text-slate-500 sm:text-[10px]">{formatMoney(product.price)}</p>
      </div>
      <button type="button" aria-label={`${product.stock === 0 ? t('homeShopOutOfStock') : added ? t('wasteGuideDetailProductAdded') : t('homeShopAddToCart')}: ${product.name}`} disabled={product.stock === 0} onClick={addToCart} className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-signal-500 bg-signal-500 text-ink-900 transition-[color,background-color,border-color,transform] hover:-translate-y-0.5 hover:bg-signal-500/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500 disabled:cursor-not-allowed disabled:opacity-40 motion-reduce:transform-none motion-reduce:transition-none sm:h-10 sm:w-10">
        <FontAwesomeIcon aria-hidden="true" icon={product.stock === 0 ? faBox : added ? faCheck : faPlus} />
      </button>
      <span className="sr-only" aria-live="polite" aria-atomic="true">{status}</span>
    </div>
  </article>;
}

function ProductArtwork({ category, name }: { category: ProductCategory; name: string }) {
  const tone = category === 'containers' ? 'text-signal-500' : category === 'bags' ? 'text-waste-infectious' : 'text-teal-700';
  return <div role="img" aria-label={name} className={`grid h-full w-full place-items-center ${tone}`}>
    <svg viewBox="0 0 300 230" aria-hidden="true" className="h-full max-h-56 w-full">
      <ellipse cx="150" cy="206" rx="84" ry="10" className="fill-ink-900/10" />
      {category === 'containers' && <g>
        <path d="M98 75h104l-10-18H108z" className="fill-current" />
        <path d="M104 77h92l-8 115a13 13 0 0 1-13 12h-50a13 13 0 0 1-13-12z" className="fill-current" />
        <rect x="123" y="65" width="54" height="8" rx="4" className="fill-ink-900/20" />
        <path d="m150 108 22 38h-44z" className="fill-ink-900" />
        <path d="M150 119v13m0 7v1" className="fill-none stroke-white" strokeWidth="4" strokeLinecap="round" />
      </g>}
      {category === 'bags' && <g>
        <path d="M97 83c4-13 17-20 31-15 14-12 36-10 48 1 16-2 27 8 27 23v89a13 13 0 0 1-13 13h-92a13 13 0 0 1-13-13V96c0-6 5-11 12-13z" className="fill-current" />
        <path d="M112 81c8-11 20-15 32-11m26-1c12 0 22 5 28 14" className="fill-none stroke-white/60" strokeWidth="4" strokeLinecap="round" />
        <path d="M150 117v48m-24-24h48m-41-17 34 34m0-34-34 34" className="fill-none stroke-white" strokeWidth="4" strokeLinecap="round" />
      </g>}
      {category === 'labels' && <g>
        <g transform="rotate(-8 150 130)"><rect x="73" y="63" width="145" height="132" rx="12" className="fill-white stroke-current" strokeWidth="6" /><path d="m145 86 23 40h-46z" className="fill-signal-500" /><path d="M145 99v12m0 6v1" className="fill-none stroke-ink-900" strokeWidth="4" strokeLinecap="round" /><path d="M99 146h98m-98 17h68" className="fill-none stroke-current" strokeWidth="5" strokeLinecap="round" /></g>
        <circle cx="220" cy="180" r="21" className="fill-signal-500" /><path d="m211 180 6 6 12-13" className="fill-none stroke-ink-900" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      </g>}
      {!['containers', 'bags', 'labels'].includes(category) && <g><rect x="92" y="48" width="116" height="146" rx="16" className="fill-white stroke-current" strokeWidth="7" /><path d="M116 88h68m-68 24h68m-68 24h48" className="fill-none stroke-current" strokeWidth="6" strokeLinecap="round" /></g>}
    </svg>
  </div>;
}

function WasteTypeLoading() {
  return <div role="status" aria-label={t('homeWasteGuideLoading')} aria-busy="true">
    <div className="grid min-h-[500px] content-center gap-6 bg-ink-900 px-5 py-12 sm:min-h-[540px] lg:min-h-[490px] lg:grid-cols-2 lg:items-center">
      <div className="mx-auto grid w-full max-w-[1200px] gap-4"><Skeleton shape="text" className="h-4 w-40 bg-white/20" /><Skeleton shape="text" className="h-24 w-2/3 bg-white/20" /><Skeleton shape="text" className="w-1/2 bg-white/20" /></div>
      <div className="mx-auto h-56 w-56 rounded-full bg-white/10 sm:h-64 sm:w-64" />
    </div>
    <div className="mx-auto grid max-w-[1200px] gap-8 px-4 py-14 sm:grid-cols-2 sm:px-6"><Skeleton className="h-56" /><Skeleton className="h-56" /></div>
  </div>;
}
