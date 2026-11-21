import { lazy, Suspense } from 'react';
import { AiLauncher, HeroSection } from './HeroSection';
import { CtaSection, PackagesSection, PartnersSection, ShopSection } from './HomeSections';

const WasteGuideSection = lazy(() => import('./WasteGuideSection'));

export function HomePage() {
  return <>
    <HeroSection />
    <PackagesSection />
    <ShopSection />
    <Suspense fallback={null}><WasteGuideSection /></Suspense>
    <PartnersSection />
    <CtaSection />
    <AiLauncher />
  </>;
}
