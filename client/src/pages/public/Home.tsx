import { AiLauncher, HeroSection } from './HeroSection';
import { CtaSection, PackagesSection, PartnersSection, ShopSection, WasteGuideSection } from './HomeSections';

export function HomePage() {
  return <>
    <HeroSection />
    <PackagesSection />
    <ShopSection />
    <WasteGuideSection />
    <PartnersSection />
    <CtaSection />
    <AiLauncher />
  </>;
}
