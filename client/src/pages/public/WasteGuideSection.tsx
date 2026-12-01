import { useEffect, useRef, useState } from 'react';
import type { KeyboardEvent, RefObject } from 'react';
import { Link } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faArrowRight, faCheck, faChevronLeft, faChevronRight, faCircleExclamation, faFlask, faTriangleExclamation } from '@fortawesome/free-solid-svg-icons';
import { m, useInView, useMotionValueEvent, useScroll, useSpring, useTransform } from 'motion/react';
import type { MotionValue } from 'motion/react';
import type { RiskLevel, WasteType, WasteTypeDTO } from '@medwaste/shared';
import { useWasteTypes } from '../../hooks';
import { t } from '../../lib/i18n';
import { Button } from '../../components/ui/Button';
import { Container } from '../../components/ui/Container';
import { EmptyState } from '../../components/ui/EmptyState';
import { Eyebrow } from '../../components/ui/Eyebrow';
import { Skeleton } from '../../components/ui/Skeleton';
import { Reveal } from '../../lib/motion/primitives';

const CARD_COUNT = 6;
const HEADER_CLASSES: Record<WasteType, string> = {
  infectious: 'bg-waste-infectious text-white',
  sharps: 'bg-waste-sharps text-ink-900',
  pathological: 'bg-waste-pathological text-white',
  pharmaceutical: 'bg-waste-pharmaceutical text-white',
  chemical: 'bg-waste-chemical text-white',
  general: 'bg-waste-general text-white',
};
const DOT_CLASSES: Record<WasteType, string> = {
  infectious: 'bg-waste-infectious',
  sharps: 'bg-waste-sharps',
  pathological: 'bg-waste-pathological',
  pharmaceutical: 'bg-waste-pharmaceutical',
  chemical: 'bg-waste-chemical',
  general: 'bg-waste-general',
};
const RISK_META: Record<RiskLevel, { icon: typeof faTriangleExclamation; label: 'riskHigh' | 'riskMedium' | 'riskLow' | 'riskSpecialHandling'; color: string }> = {
  high: { icon: faTriangleExclamation, label: 'riskHigh', color: 'text-waste-infectious' },
  medium: { icon: faCircleExclamation, label: 'riskMedium', color: 'text-ink-900' },
  low: { icon: faCheck, label: 'riskLow', color: 'text-teal-700' },
};

export interface CardMotion {
  translateY: number;
  scale: number;
  opacity: number;
}

/** Pure, continuous card transform mapping for a card's fractional distance from the front. */
export function cardMotion(distance: number): CardMotion {
  if (distance <= -1) return { translateY: -48, scale: 0.97, opacity: 0 };
  if (distance < 0) {
    const progress = distance + 1;
    return { translateY: -48 * (1 - progress), scale: 0.97 + 0.03 * progress, opacity: progress };
  }

  const behind = Math.min(distance, 3);
  return {
    translateY: -behind * 14,
    scale: 1 - behind * 0.04,
    opacity: distance <= 3 ? 1 : clamp(4 - distance, 0, 1),
  };
}

/** Maps scroll progress to the continuous card position, preserving readable holds at both ends. */
export function progressToCardPosition(progress: number, cardCount: number): number {
  if (cardCount <= 1) return 0;
  const rawPosition = clamp((progress - 0.04) / 0.88, 0, 1) * (cardCount - 1);
  const card = Math.floor(rawPosition);
  const fraction = rawPosition - card;
  // A short hold at each card gives its content time to be read while scrolling.
  const transition = clamp((fraction - 0.12) / 0.76, 0, 1);
  return Math.min(card + transition * transition * (3 - 2 * transition), cardCount - 1);
}

/** Calculates the document scroll target for one card using useScroll's start/start, end/end range. */
export function getCardScrollTarget(documentTop: number, wrapperHeight: number, viewportHeight: number, cardIndex: number, cardCount: number): number {
  const maxScrollRange = Math.max(0, wrapperHeight - viewportHeight);
  const cardProgress = cardCount <= 1 ? 0 : clamp(cardIndex / (cardCount - 1), 0, 1);
  return documentTop + maxScrollRange * (0.04 + cardProgress * 0.88);
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export default function WasteGuideSection() {
  const { data, isLoading, isError, refetch } = useWasteTypes();
  const pinnedMode = usePinnedMode();
  const wasteTypes = data ?? [];

  if (pinnedMode && !isError && (isLoading || wasteTypes.length > 0)) {
    return <PinnedWasteGuide wasteTypes={wasteTypes} isLoading={isLoading} />;
  }

  return <section id="waste-guide" aria-labelledby="home-waste-guide-heading" className="scroll-mt-20 bg-white py-9 sm:py-12 lg:py-16">
    <Container>
      <div className="grid items-center gap-6 lg:grid-cols-[minmax(0,0.78fr)_minmax(0,1.22fr)] lg:gap-9 xl:gap-12">
        <WasteGuideIntro />
        <div className="min-w-0">
          {isLoading && <WasteGuideSkeleton />}
          {isError && <div role="alert" className="grid justify-items-center gap-4 rounded-3xl border border-mist-100 bg-white px-6 py-10 text-center">
            <p className="max-w-md text-sm leading-6 text-slate-500">{t('homeWasteGuideError')}</p>
            <Button type="button" variant="outline" onClick={() => { void refetch(); }}>{t('homeRetry')}</Button>
          </div>}
          {!isLoading && !isError && wasteTypes.length === 0 && <EmptyState icon={faFlask} title={t('homeWasteGuideEmptyTitle')} description={t('homeWasteGuideEmptyDescription')} />}
          {!isLoading && !isError && wasteTypes.length > 0 && <><MobileWasteCarousel wasteTypes={wasteTypes} /><WasteGuideList wasteTypes={wasteTypes} reveal={!prefersReducedMotion()} /></>}
        </div>
      </div>
    </Container>
  </section>;
}

function PinnedWasteGuide({ wasteTypes, isLoading }: { wasteTypes: WasteTypeDTO[]; isLoading: boolean }) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: wrapperRef, offset: ['start start', 'end end'] });
  const smoothProgress = useSpring(scrollYProgress, { stiffness: 105, damping: 30, mass: 0.45 });
  const cardCount = wasteTypes.length || CARD_COUNT;
  const position = useTransform(smoothProgress, (progress) => progressToCardPosition(progress, cardCount));
  const inView = useInView(wrapperRef, { amount: 0.01 });

  return <section id="waste-guide" aria-labelledby="home-waste-guide-heading" className="bg-white">
    <div ref={wrapperRef} className="relative" style={{ height: `calc(100svh + ${(cardCount - 1) * 44}vh)` }}>
      <div className="sticky top-24 flex h-[calc(100svh-7rem)] items-center">
        <Container>
          <div className="grid items-center gap-8 md:grid-cols-[minmax(14rem,0.82fr)_minmax(0,1.18fr)] lg:gap-12 xl:gap-16">
            <WasteGuideIntro />
            {isLoading
              ? <WasteGuideStackSkeleton />
              : <WasteGuideCardStack
                wasteTypes={wasteTypes}
                position={position}
                wrapperRef={wrapperRef}
                inView={inView}
                reducedMotion={false}
              />}
          </div>
        </Container>
      </div>
    </div>
  </section>;
}

function usePinnedMode(): boolean {
  const [pinned, setPinned] = useState(() => matchesPinnedMode());

  useEffect(() => {
    if (!window.matchMedia) return;
    const media = window.matchMedia('(min-width: 768px) and (min-height: 640px) and (prefers-reduced-motion: no-preference)');
    const update = () => setPinned(media.matches);
    update();
    media.addEventListener?.('change', update);
    return () => media.removeEventListener?.('change', update);
  }, []);

  return pinned;
}

function matchesPinnedMode(): boolean {
  return typeof window !== 'undefined'
    && Boolean(window.matchMedia?.('(min-width: 768px) and (min-height: 640px) and (prefers-reduced-motion: no-preference)').matches);
}

function WasteGuideIntro() {
  return <Reveal className="max-w-xl">
    <div aria-hidden="true" className="public-icon-tile grid h-12 w-12 place-items-center rounded-2xl bg-waste-infectious text-white shadow-sm md:h-16 md:w-16">
      <FontAwesomeIcon icon={faFlask} className="text-xl md:text-2xl" />
    </div>
    <Eyebrow className="mt-4">{t('homeWasteGuideEyebrow')}</Eyebrow>
    <h2 id="home-waste-guide-heading" className="mt-2 max-w-lg font-display text-[clamp(1.85rem,2.8vw,2.6rem)] font-semibold leading-[0.98] tracking-[-0.045em] text-ink-900">{t('homeWasteGuideTitle')}</h2>
    <p className="mt-3 max-w-lg text-sm leading-6 text-slate-500 sm:text-base sm:leading-7">{t('homeWasteGuideDescription')}</p>
    <Button to="/waste-guide" variant="secondary" trailingIcon={faArrowRight} className="mt-4">{t('homeWasteGuideExplore')}</Button>
  </Reveal>;
}

interface WasteGuideCardStackProps {
  wasteTypes: WasteTypeDTO[];
  position: MotionValue<number>;
  wrapperRef: RefObject<HTMLDivElement | null>;
  inView: boolean;
  reducedMotion: boolean;
}

export function WasteGuideCardStack({ wasteTypes, position, wrapperRef, inView, reducedMotion }: WasteGuideCardStackProps) {
  const initialIndex = clamp(Math.round(position.get()), 0, wasteTypes.length - 1);
  const [activeIndex, setActiveIndex] = useState(initialIndex);
  const activeIndexRef = useRef(initialIndex);
  const [announcedIndex, setAnnouncedIndex] = useState<number | null>(null);
  const roundedProgress = useTransform(position, (value) => wasteTypes.length <= 1 ? 1 : Math.round(value) / (wasteTypes.length - 1));
  const counterText = formatCounter(activeIndex, wasteTypes.length);
  const activeWasteType = wasteTypes[activeIndex];

  useMotionValueEvent(position, 'change', (value) => {
    const nextIndex = clamp(Math.round(value), 0, wasteTypes.length - 1);
    if (activeIndexRef.current === nextIndex) return;
    activeIndexRef.current = nextIndex;
    setActiveIndex(nextIndex);
  });

  useEffect(() => {
    const timeout = window.setTimeout(() => setAnnouncedIndex(activeIndex), 350);
    return () => window.clearTimeout(timeout);
  }, [activeIndex]);

  const navigateTo = (index: number) => {
    const wrapper = wrapperRef.current;
    if (!wrapper) return;
    const documentTop = wrapper.getBoundingClientRect().top + window.scrollY;
    const target = getCardScrollTarget(documentTop, wrapper.offsetHeight, window.innerHeight, index, wasteTypes.length);
    window.scrollTo({ top: target, behavior: reducedMotion ? 'instant' : 'smooth' });
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === 'ArrowLeft' && activeIndex > 0) {
      event.preventDefault();
      navigateTo(activeIndex - 1);
    } else if (event.key === 'ArrowRight' && activeIndex < wasteTypes.length - 1) {
      event.preventDefault();
      navigateTo(activeIndex + 1);
    }
  };

  return <div onKeyDown={handleKeyDown}>
    <div role="region" aria-roledescription="carousel" aria-label={t('homeWasteGuideCarouselLabel')}>
      <div className="relative h-[22rem]" data-testid="waste-guide-stack">
        {wasteTypes.map((wasteType, index) => <AnimatedWasteCard
          key={wasteType.key}
          wasteType={wasteType}
          index={index}
          total={wasteTypes.length}
          position={position}
          isFront={index === activeIndex}
          inView={inView}
          activeIndex={activeIndex}
        />)}
      </div>

      <div className="mt-5 flex items-center justify-between gap-4">
        <span className="font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-slate-500 tabular-nums" data-testid="waste-guide-counter">{counterText}</span>
        <div className="flex items-center gap-2">
          <button type="button" aria-label={t('homeWasteGuidePrevious')} disabled={activeIndex === 0} onClick={() => navigateTo(activeIndex - 1)} className="grid h-11 w-11 place-items-center rounded-full border border-mist-100 bg-white text-ink-900 transition-colors hover:bg-mist-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 disabled:cursor-not-allowed disabled:opacity-40 motion-reduce:transition-none">
            <FontAwesomeIcon icon={faChevronLeft} aria-hidden="true" />
          </button>
          <button type="button" aria-label={t('homeWasteGuideNext')} disabled={activeIndex === wasteTypes.length - 1} onClick={() => navigateTo(activeIndex + 1)} className="grid h-11 w-11 place-items-center rounded-full bg-ink-900 text-white transition-colors hover:bg-teal-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 disabled:cursor-not-allowed disabled:opacity-40 motion-reduce:transition-none">
            <FontAwesomeIcon icon={faChevronRight} aria-hidden="true" />
          </button>
        </div>
      </div>
      <div className="mt-3 h-1 overflow-hidden rounded-full bg-mist-100" role="progressbar" aria-label={t('homeWasteGuideProgress')} aria-valuemin={1} aria-valuemax={wasteTypes.length} aria-valuenow={activeIndex + 1} aria-valuetext={counterText}>
        <m.div className="h-full origin-left rounded-full bg-teal-700" style={{ scaleX: roundedProgress }} />
      </div>
      <span className="sr-only" aria-live="polite" aria-atomic="true" data-testid="waste-guide-live-region">
        {announcedIndex === null || !wasteTypes[announcedIndex] ? '' : t('homeWasteGuideLiveAnnouncement')
          .replace('{number}', String(announcedIndex + 1))
          .replace('{count}', String(wasteTypes.length))
          .replace('{name}', wasteTypes[announcedIndex].name)}
      </span>
      {activeWasteType && <span className="sr-only" data-testid="waste-guide-active-name">{activeWasteType.name}</span>}
    </div>
  </div>;
}

function AnimatedWasteCard({ wasteType, index, total, position, isFront, inView, activeIndex }: {
  wasteType: WasteTypeDTO;
  index: number;
  total: number;
  position: MotionValue<number>;
  isFront: boolean;
  inView: boolean;
  activeIndex: number;
}) {
  const y = useTransform(position, (value) => cardMotion(index - value).translateY);
  const x = useTransform(position, (value) => value > index ? -24 * Math.min(value - index, 1) : 0);
  const rotate = useTransform(position, (value) => value > index ? -1.6 * Math.min(value - index, 1) : 0);
  const scale = useTransform(position, (value) => cardMotion(index - value).scale);
  const opacity = useTransform(position, (value) => cardMotion(index - value).opacity);

  return <m.div
    role="group"
    aria-roledescription="slide"
    aria-label={t('homeWasteGuideSlideLabel').replace('{number}', String(index + 1)).replace('{count}', String(total))}
    aria-hidden={!isFront}
    inert={!isFront}
    data-testid="waste-guide-card"
    data-card-index={index}
    className={`absolute inset-x-0 top-0 flex h-full flex-col overflow-hidden rounded-2xl border border-mist-100 bg-white shadow-[0_10px_28px_rgba(10,31,38,0.08)] ${inView ? 'will-change-transform' : ''}`}
    style={{ x, y, rotate, scale, opacity, zIndex: isFront ? total + 1 : total - Math.abs(index - activeIndex), transformOrigin: 'center top' }}
  >
    <WasteGuideCardBody wasteType={wasteType} index={index} total={total} />
  </m.div>;
}

function WasteGuideList({ wasteTypes, reveal }: { wasteTypes: WasteTypeDTO[]; reveal: boolean }) {
  return <div className="hidden gap-5 md:grid" data-testid="waste-guide-list">
    {wasteTypes.map((wasteType, index) => {
      const card = <WasteGuideCardBody wasteType={wasteType} index={index} total={wasteTypes.length} />;
      return reveal
        ? <m.article key={wasteType.key} initial={{ opacity: 0, x: 24 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true, amount: 0.15 }} transition={{ duration: 0.38, delay: index * 0.055, ease: [0.22, 1, 0.36, 1] }} className="overflow-hidden rounded-2xl border border-mist-100 bg-white shadow-sm">{card}</m.article>
        : <article key={wasteType.key} className="overflow-hidden rounded-2xl border border-mist-100 bg-white shadow-sm">{card}</article>;
    })}
  </div>;
}

function MobileWasteCarousel({ wasteTypes }: { wasteTypes: WasteTypeDTO[] }) {
  const [index, setIndex] = useState(0);
  const current = wasteTypes[index];
  if (!current) return null;
  const cardBody = <WasteGuideCardBody wasteType={current} index={index} total={wasteTypes.length} />;
  const cardClass = 'min-h-72 overflow-hidden rounded-2xl border border-mist-100 bg-white shadow-sm';
  const cardLabel = t('homeWasteGuideSlideLabel').replace('{number}', String(index + 1)).replace('{count}', String(wasteTypes.length));
  return <div className="md:hidden" role="region" aria-roledescription="carousel" aria-label={t('homeWasteGuideCarouselLabel')}>
    {prefersReducedMotion()
      ? <div key={current.key} className={cardClass} aria-label={cardLabel}>{cardBody}</div>
      : <m.div key={current.key} initial={{ opacity: 0, x: 18 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.3 }} className={cardClass} aria-label={cardLabel}>{cardBody}</m.div>}
    <div className="mt-4 flex items-center justify-between gap-3">
      <span className="font-mono text-xs text-teal-700" aria-live="polite">{formatCounter(index, wasteTypes.length)}</span>
      <div className="flex gap-2">
        <button type="button" aria-label={t('homeWasteGuidePrevious')} disabled={index === 0} onClick={() => setIndex(index - 1)} className="grid h-11 w-11 place-items-center rounded-full border border-mist-100 disabled:opacity-40"><FontAwesomeIcon icon={faChevronLeft} /></button>
        <button type="button" aria-label={t('homeWasteGuideNext')} disabled={index === wasteTypes.length - 1} onClick={() => setIndex(index + 1)} className="grid h-11 w-11 place-items-center rounded-full bg-ink-900 text-white disabled:opacity-40"><FontAwesomeIcon icon={faChevronRight} /></button>
      </div>
    </div>
  </div>;
}

function WasteGuideCardBody({ wasteType, index, total }: { wasteType: WasteTypeDTO; index: number; total: number }) {
  const risk = wasteType.key === 'chemical'
    ? { ...RISK_META[wasteType.risk], label: 'riskSpecialHandling' as const, icon: faCircleExclamation }
    : RISK_META[wasteType.risk];
  return <>
    <div className={`flex min-h-12 items-center justify-between gap-3 px-4 py-2.5 sm:px-5 ${HEADER_CLASSES[wasteType.key]}`}>
      <span className="font-mono text-[9px] font-medium uppercase tracking-[0.13em] tabular-nums">{formatCounter(index, total)}</span>
      <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 font-mono text-[8px] font-semibold uppercase tracking-[0.08em] text-ink-900">
        <FontAwesomeIcon icon={risk.icon} aria-hidden="true" className={risk.color} />
        {t(risk.label)}
      </span>
    </div>
    <div className="flex min-h-0 flex-1 flex-col gap-3 p-4 sm:gap-4 sm:p-5 lg:p-6">
      <div>
        <p className="font-mono text-[8px] font-medium uppercase tracking-[0.16em] text-teal-700">{t('homeWasteGuideClassification')}</p>
        <h3 className="mt-2 font-display text-xl font-semibold leading-tight tracking-[-0.025em] text-ink-900 sm:text-2xl">{wasteType.name}</h3>
      </div>
      <p className="text-xs leading-5 text-slate-500 sm:text-sm sm:leading-6">{wasteType.description}</p>
      <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-mist-100 pt-3">
        <span className="inline-flex min-w-0 items-center gap-2 rounded-full border border-mist-100 bg-white-50 px-3 py-1.5 font-mono text-[8px] font-medium uppercase tracking-[0.08em] text-ink-900">
          <span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${DOT_CLASSES[wasteType.key]}`} />
          <span>{wasteType.containerLabel}</span>
        </span>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[10px] font-semibold">
          <Link to={`/waste-guide/${wasteType.key}`} tabIndex={0} className="inline-flex items-center gap-1.5 rounded text-ink-900 hover:text-teal-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500">{t('homeWasteGuideViewGuidelines')}<FontAwesomeIcon icon={faArrowRight} aria-hidden="true" /></Link>
          {wasteType.suggestedProducts.length > 0 && <Link to={`/shop?wasteType=${encodeURIComponent(wasteType.key)}`} className="inline-flex items-center gap-1.5 rounded text-ink-900 hover:text-teal-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500">{t('homeWasteGuideShopSupplies')}<FontAwesomeIcon icon={faArrowRight} aria-hidden="true" /></Link>}
        </div>
      </div>
    </div>
  </>;
}

function WasteGuideSkeleton() {
  return <div className="grid gap-4 rounded-2xl border border-mist-100 p-5" role="status" aria-label={t('homeWasteGuideLoading')} aria-busy="true">
    <Skeleton shape="text" className="w-1/3" />
    <Skeleton shape="text" className="h-8 w-2/3" />
    <Skeleton shape="text" className="h-16 w-full" />
    <Skeleton shape="text" className="mt-3 h-10 w-1/2" />
  </div>;
}

function WasteGuideStackSkeleton() {
  return <div className="grid h-[22rem] content-start gap-4 rounded-2xl border border-mist-100 p-5" role="status" aria-label={t('homeWasteGuideLoading')} aria-busy="true">
    <Skeleton shape="text" className="w-1/3" />
    <Skeleton shape="text" className="h-8 w-2/3" />
    <Skeleton shape="text" className="h-16 w-full" />
    <Skeleton shape="text" className="mt-3 h-10 w-1/2" />
  </div>;
}

function formatCounter(index: number, total: number): string {
  return `${String(index + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}`;
}

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
}
