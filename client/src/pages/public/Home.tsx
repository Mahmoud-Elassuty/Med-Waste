import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { AiLauncher, HeroSection } from './HeroSection';
import { HomeSeo } from './HomeSeo';
import { t } from '../../lib/i18n';
import { Skeleton } from '../../components/ui/Skeleton';
import { AnimatePresence, m, useReducedMotion } from 'motion/react';
import { LogoMark } from '../../components/brand/LogoMark';

const PackagesSection = lazy(() => import('./HomeSections').then(({ PackagesSection: Component }) => ({ default: Component })));
const ShopSection = lazy(() => import('./HomeSections').then(({ ShopSection: Component }) => ({ default: Component })));
const PartnersSection = lazy(() => import('./HomeSections').then(({ PartnersSection: Component }) => ({ default: Component })));
const CtaSection = lazy(() => import('./HomeSections').then(({ CtaSection: Component }) => ({ default: Component })));
const WasteGuideSection = lazy(() => import('./WasteGuideSection'));

function HomeSectionFallback({ id, label, size }: { id: string; label: string; size: 'packages' | 'shop' | 'partners' | 'cta' | 'waste' }) {
  const reservedHeight = {
    packages: 'min-h-[1720px] min-[560px]:min-h-[760px] lg:min-h-[680px]',
    shop: 'min-h-[340px] sm:min-h-[930px] lg:min-h-[700px]',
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
  useEffect(() => { const timer = window.setTimeout(() => setShowIntro(false), 650); return () => window.clearTimeout(timer); }, []);
  return <>
    <AnimatePresence>{showIntro && <m.div aria-hidden="true" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }} className="pointer-events-none fixed inset-0 z-50 grid place-items-center bg-white/10 backdrop-blur-[2px]"><m.div initial={{ opacity: 0, scale: 0.78 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 1.12 }} transition={{ duration: 0.42, ease: 'easeOut' }} className="rounded-full bg-white/80 p-4 shadow-[0_16px_48px_rgba(10,31,38,0.16)]"><LogoMark className="h-20 w-20 drop-shadow-lg sm:h-24 sm:w-24" /></m.div></m.div>}</AnimatePresence>
    <HomeSeo />
    <HeroSection />
    <DeferredHomeSection id="packages" label={t('homePackagesLoading')} size="packages"><PackagesSection /></DeferredHomeSection>
    <DeferredHomeSection id="shop" label={t('homeShopLoading')} size="shop"><ShopSection /></DeferredHomeSection>
    <DeferredHomeSection id="waste-guide" label={t('homeWasteGuideLoading')} size="waste"><WasteGuideSection /></DeferredHomeSection>
    <DeferredHomeSection id="partners" label={t('homePartnersHeading')} size="partners"><PartnersSection /></DeferredHomeSection>
    <DeferredHomeSection id="cta" label={t('homeCtaHeading')} size="cta"><CtaSection /></DeferredHomeSection>
    <AiLauncher />
  </>;
}

export { HomeSectionFallback };

function DeferredHomeSection({ id, label, size, children }: { id: string; label: string; size: 'packages' | 'shop' | 'partners' | 'cta' | 'waste'; children: ReactNode }) {
  const sectionRef = useRef<HTMLDivElement>(null);
  const [nearViewport, setNearViewport] = useState(false);
  const reducedMotion = useReducedMotion();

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

  if (size === 'shop') return <div ref={sectionRef} data-testid="home-shop-deferred">{content}</div>;

  return <m.div ref={sectionRef} data-testid={`home-${size}-deferred`} initial={reducedMotion ? false : { opacity: 0.9, x: size === 'cta' ? 0 : size === 'partners' ? 20 : -20 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true, amount: 0.25, margin: '0px 0px -80px 0px' }} transition={{ duration: 0.62, ease: [0.22, 1, 0.36, 1] }}>
    {content}
  </m.div>;
}
