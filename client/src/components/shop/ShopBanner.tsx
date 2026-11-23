import { faBagShopping } from '@fortawesome/free-solid-svg-icons';
import { Button } from '../ui/Button';
import { Container } from '../ui/Container';
import { t } from '../../lib/i18n';

export function ShopBanner({ productCount, cartCount, onOpenCart }: {
  productCount: number;
  cartCount: number;
  onOpenCart: () => void;
}) {
  return <section aria-labelledby="shop-page-title" className="relative isolate overflow-hidden bg-ink-900">
    <img src="/shop-banner.jpg" alt="" aria-hidden="true" width={512} height={256} fetchPriority="high" className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center" />
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-gradient-to-r from-ink-900/95 via-ink-900/75 to-teal-700/45" />
    <Container className="relative z-10 flex flex-col justify-between gap-6 py-9 sm:py-10 md:flex-row md:items-end md:gap-8 lg:py-12">
      <div className="max-w-2xl">
        <p className="font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-signal-500 sm:text-xs">
          {t('shopBannerEyebrow')} · {productCount} {productCount === 1 ? t('shopItemSingular') : t('shopItemPlural')}
        </p>
        <h1 id="shop-page-title" className="mt-3 font-display text-3xl font-semibold leading-tight tracking-tight text-white sm:text-4xl lg:text-5xl">{t('shopBannerTitle')}</h1>
        <p className="mt-3 max-w-xl text-sm leading-6 text-white/85 sm:text-base">{t('shopBannerDescription')}</p>
      </div>
      <Button
        type="button"
        variant="outline"
        size="md"
        leadingIcon={faBagShopping}
        onClick={onOpenCart}
        className="min-h-12 shrink-0 border-white/70 bg-white px-5 text-ink-900 hover:bg-white-50 hover:text-ink-900 focus-visible:ring-offset-ink-900"
      >{t('shopReviewCart')} ({cartCount})</Button>
    </Container>
  </section>;
}
