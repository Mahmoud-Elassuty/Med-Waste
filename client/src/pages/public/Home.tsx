import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { HeroSection } from './HeroSection';
import { HomeSeo } from './HomeSeo';
import { t } from '../../lib/i18n';
import { Skeleton } from '../../components/ui/Skeleton';
import { AnimatePresence, m } from 'motion/react';
import { logoMarkSimplifiedPath } from '../../components/brand/LogoMarkPaths';

const PackagesSection = lazy(() => import('./HomeSections').then(({ PackagesSection: Component }) => ({ default: Component })));
const ShopSection = lazy(() => import('./HomeSections').then(({ ShopSection: Component }) => ({ default: Component })));
const PartnersSection = lazy(() => import('./HomeSections').then(({ PartnersSection: Component }) => ({ default: Component })));
const CtaSection = lazy(() => import('./HomeSections').then(({ CtaSection: Component }) => ({ default: Component })));
const WasteGuideSection = lazy(() => import('./WasteGuideSection'));

function HomeSectionFallback({ id, label, size }: { id: string; label: string; size: 'packages' | 'shop' | 'partners' | 'cta' | 'waste' }) {
  const reservedHeight = {
    packages: 'min-h-[24rem] sm:min-h-[760px] lg:min-h-[680px]',
    shop: 'min-h-[24rem] sm:min-h-[930px] lg:min-h-[700px]',
    partners: 'min-h-[180px]',
    cta: 'min-h-[400px] sm:min-h-[440px]',
    waste: 'min-h-[650px] lg:min-h-[720px]',
  }[size];
  const background = size === 'cta' ? 'bg-ink-900' : size === 'shop' ? 'bg-white-50' : 'bg-white';

  return <section id={id} aria-label={label} aria-busy="true" data-testid={`home-${size}-fallback`} data-reserves-space="true" className={`grid content-center ${background} py-16 ${reservedHeight}`}>
    <div role="status" aria-label={label} aria-busy="true" aria-hidden="false" className="mx-auto grid w-full max-w-7xl gap-8 px-5 lg:grid-cols-2">
      <div aria-hidden="true" className="grid content-center gap-4">
        <Skeleton shape="circle" className="h-14 w-14" />
        <Skeleton shape="text" className="w-1/3" />
        <Skeleton shape="text" className="h-12 w-4/5" />
        <Skeleton shape="text" className="w-full" />
        <Skeleton shape="text" className="w-2/3" />
      </div>
      {size === 'partners'
        ? <div aria-hidden="true" className="grid content-center gap-px overflow-hidden rounded-2xl border border-mist-100 bg-mist-100 sm:grid-cols-5">{Array.from({ length: 5 }, (_, index) => <Skeleton key={index} className="h-20 rounded-none bg-white" />)}</div>
        : size === 'cta'
        ? <div aria-hidden="true" className="grid content-center justify-items-center gap-5"><Skeleton shape="text" className="w-1/4" /><Skeleton shape="text" className="h-14 w-3/4" /><Skeleton shape="text" className="w-1/3" /></div>
        : <div aria-hidden="true" className="grid content-center gap-4 sm:grid-cols-3">{Array.from({ length: 3 }, (_, index) => <div key={index} className="grid min-h-72 content-start gap-5 rounded-3xl border border-mist-100 bg-white p-5"><Skeleton className="aspect-square w-full rounded-2xl" /><Skeleton shape="text" className="w-2/3" /><Skeleton shape="text" className="w-full" /><Skeleton shape="text" className="h-10 w-full rounded-full" /></div>)}</div>}
    </div>
  </section>;
}

export function HomePage() {
  const [showIntro, setShowIntro] = useState(true);
  useEffect(() => { const timer = window.setTimeout(() => setShowIntro(false), 900); return () => window.clearTimeout(timer); }, []);
  return <>
    <AnimatePresence>{showIntro && <m.div aria-hidden="true" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.12 }} className="pointer-events-none fixed inset-0 z-50 grid place-items-center bg-ink-900/10 backdrop-blur-[2px]"><m.svg viewBox="0 0 100 100" initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 1.08 }} transition={{ duration: 0.3, ease: 'easeOut' }} className="h-24 w-24 drop-shadow-xl sm:h-28 sm:w-28"><defs><linearGradient id="home-intro-ring" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#c4d88b" /><stop offset="0.55" stopColor="#59c9d3" /><stop offset="1" stopColor="#b7d9ab" /></linearGradient></defs><circle cx="50" cy="50" r="44" fill="none" stroke="url(#home-intro-ring)" strokeWidth="5" /><path d={logoMarkSimplifiedPath} fill="#0b262d" /></m.svg></m.div>}</AnimatePresence>
    <HomeSeo />
    <HeroSection onContentReady={() => setShowIntro(false)} />
    <DeferredHomeSection id="packages" label={t('homePackagesLoading')} size="packages"><PackagesSection /></DeferredHomeSection>
    <DeferredHomeSection id="shop" label={t('homeShopLoading')} size="shop"><ShopSection /></DeferredHomeSection>
    <DeferredHomeSection id="waste-guide" label={t('homeWasteGuideLoading')} size="waste"><WasteGuideSection /></DeferredHomeSection>
    <DeferredHomeSection id="partners" label={t('homePartnersHeading')} size="partners"><PartnersSection /></DeferredHomeSection>
    <DeferredHomeSection id="cta" label={t('homeCtaHeading')} size="cta"><CtaSection /></DeferredHomeSection>
  </>;
}

export { HomeSectionFallback };

function DeferredHomeSection({ id, label, size, children }: { id: string; label: string; size: 'packages' | 'shop' | 'partners' | 'cta' | 'waste'; children: ReactNode }) {
  const sectionRef = useRef<HTMLDivElement>(null);
  const [nearViewport, setNearViewport] = useState(false);

  useEffect(() => {
    const element = sectionRef.current;
    if (!element) return;
    if (typeof IntersectionObserver === 'undefined') {
      setNearViewport(true);
      return;
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) return;
      setNearViewport(true);
      observer.disconnect();
    }, { rootMargin: '0px 0px 600px 0px' });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const content = nearViewport
    ? <Suspense fallback={<HomeSectionFallback id={id} label={label} size={size} />}>{children}</Suspense>
    : <HomeSectionFallback id={id} label={label} size={size} />;

  return <div ref={sectionRef} data-testid={`home-${size}-deferred`}>
    {content}
  </div>;
}
