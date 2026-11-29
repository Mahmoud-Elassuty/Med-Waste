import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { AiLauncher, HeroSection } from './HeroSection';
import { HomeSeo } from './HomeSeo';
import { t } from '../../lib/i18n';
import { Skeleton } from '../../components/ui/Skeleton';

const PackagesSection = lazy(() => import('./HomeSections').then(({ PackagesSection: Component }) => ({ default: Component })));
const ShopSection = lazy(() => import('./HomeSections').then(({ ShopSection: Component }) => ({ default: Component })));
const PartnersSection = lazy(() => import('./HomeSections').then(({ PartnersSection: Component }) => ({ default: Component })));
const CtaSection = lazy(() => import('./HomeSections').then(({ CtaSection: Component }) => ({ default: Component })));
const WasteGuideSection = lazy(() => import('./WasteGuideSection'));

function HomeSectionFallback({ id, label, size }: { id: string; label: string; size: 'packages' | 'shop' | 'partners' | 'cta' | 'waste' }) {
  const reservedHeight = {
    packages: 'min-h-[1720px] min-[560px]:min-h-[760px] lg:min-h-[680px]',
    shop: 'min-h-[2050px] min-[560px]:min-h-[930px] lg:min-h-[700px]',
    partners: 'min-h-[180px]',
    cta: 'min-h-[400px] sm:min-h-[440px]',
    waste: 'min-h-[900px] lg:min-h-[720px]',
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
  return <>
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

  return <div ref={sectionRef} data-testid={`home-${size}-deferred`}>
    {nearViewport
      ? <Suspense fallback={<HomeSectionFallback id={id} label={label} size={size} />}>{children}</Suspense>
      : <HomeSectionFallback id={id} label={label} size={size} />}
  </div>;
}
