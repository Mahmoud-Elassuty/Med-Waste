import { useEffect, useRef, useState } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faArrowDown, faBagShopping, faBiohazard, faBoxOpen } from '@fortawesome/free-solid-svg-icons';
import { m, useReducedMotion } from 'motion/react';
import { Button } from '../../components/ui/Button';
import { Container } from '../../components/ui/Container';
import { t } from '../../lib/i18n';

const heroMp4 = '/media/hero.mp4';
const heroPoster = '/media/hero-poster.webp';

type NavigatorWithConnection = Navigator & {
  connection?: EventTarget & { saveData?: boolean };
};

function isReducedMotion(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function canPlayHeroVideo(): boolean {
  if (isReducedMotion() || typeof navigator === 'undefined') return false;
  return !(navigator as NavigatorWithConnection).connection?.saveData;
}

function useHeroVideoPreference(): boolean {
  const [enabled, setEnabled] = useState(canPlayHeroVideo);

  useEffect(() => {
    const mediaQuery = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const connection = (navigator as NavigatorWithConnection).connection;
    const update = () => setEnabled(canPlayHeroVideo());
    mediaQuery?.addEventListener?.('change', update);
    connection?.addEventListener?.('change', update);
    return () => {
      mediaQuery?.removeEventListener?.('change', update);
      connection?.removeEventListener?.('change', update);
    };
  }, []);

  return enabled;
}

export function HeroBackground() {
  const videoAllowed = useHeroVideoPreference();
  const [videoFailed, setVideoFailed] = useState(false);
  const [videoReady, setVideoReady] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (!videoAllowed || videoFailed) return;
    const video = videoRef.current;
    if (!video) return;
    let playbackPending = false;

    const markPlaybackStarted = () => {
      playbackPending = false;
      setVideoReady(true);
    };

    const resumePlayback = () => {
      if (document.visibilityState === 'hidden') return;
      if (!video.paused && !video.ended) {
        setVideoReady(true);
        return;
      }
      if (playbackPending) return;
      playbackPending = true;
      video.muted = true;
      const playback = video.play();
      if (playback && typeof playback.catch === 'function') {
        void playback.catch(() => { playbackPending = false; });
      } else {
        playbackPending = false;
      }
    };

    video.addEventListener('playing', markPlaybackStarted);
    resumePlayback();
    video.addEventListener('loadeddata', resumePlayback);
    video.addEventListener('canplay', resumePlayback);
    document.addEventListener('visibilitychange', resumePlayback);
    window.addEventListener('pageshow', resumePlayback);
    window.addEventListener('focus', resumePlayback);
    const visibilityObserver = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) resumePlayback();
      else video.pause();
    }, { threshold: 0.1 });
    visibilityObserver?.observe(video);
    return () => {
      visibilityObserver?.disconnect();
      video.removeEventListener('playing', markPlaybackStarted);
      video.removeEventListener('loadeddata', resumePlayback);
      video.removeEventListener('canplay', resumePlayback);
      document.removeEventListener('visibilitychange', resumePlayback);
      window.removeEventListener('pageshow', resumePlayback);
      window.removeEventListener('focus', resumePlayback);
    };
  }, [videoAllowed, videoFailed]);

  return <div className="absolute inset-0 overflow-hidden bg-ink-900" aria-hidden="true">
    <div data-testid="hero-gradient-fallback" className="pointer-events-none absolute inset-0 bg-gradient-to-br from-ink-900 via-ink-900 to-teal-700 bg-cover bg-center" style={{ backgroundImage: `linear-gradient(135deg, rgb(10 31 38 / 0.86), rgb(10 31 38 / 0.74)), url('${heroPoster}')` }} />
    {videoAllowed && !videoFailed && <video
      ref={videoRef}
      data-testid="hero-video"
      autoPlay
      muted
      loop
      playsInline
      poster={heroPoster}
      preload="metadata"
      onError={() => setVideoFailed(true)}
      className={`absolute inset-0 h-full w-full bg-transparent object-cover transition-opacity duration-500 motion-reduce:transition-none ${videoReady ? 'opacity-100' : 'opacity-0'}`}
    >
      {/* PLACEHOLDER media path; replace with approved ambient footage before launch. */}
      <source src={heroMp4} type="video/mp4" />
    </video>}
    <div className="absolute inset-0 bg-ink-900/65" />
    <div className="absolute inset-0 bg-gradient-to-b from-ink-900/35 via-transparent to-ink-900/70" />
  </div>;
}

function scrollToSection(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: isReducedMotion() ? 'instant' : 'smooth', block: 'start' });
}

export function HeroSection({ onContentReady }: { onContentReady?: () => void }) {
  const motionPreference = useReducedMotion();
  const reducedMotion = motionPreference ?? isReducedMotion();
  const scrollActions = [
    { label: 'navPackages', target: 'packages', icon: faBoxOpen, color: 'text-signal-500' },
    { label: 'navShop', target: 'shop', icon: faBagShopping, color: 'text-teal-300' },
    { label: 'navWasteGuide', target: 'waste-guide', icon: faBiohazard, color: 'text-white' },
  ] as const;

  return <section id="top" aria-labelledby="home-hero-heading" className="relative isolate grid w-full overflow-hidden bg-ink-900" style={{ height: 'calc(100svh - 5rem)', minHeight: '24rem' }}>
    <HeroBackground />
    <Container className="relative z-10 flex min-h-0 flex-col items-center justify-center pb-20 pt-20 text-center text-white">
      <m.h1 id="home-hero-heading" initial={reducedMotion ? false : { opacity: 0, y: 18 }} animate={reducedMotion ? { opacity: 1, y: 0 } : { opacity: 1, y: 0, backgroundPosition: ['0% 50%', '100% 50%', '0% 50%'] }} transition={{ opacity: { duration: 0.4 }, y: { duration: 0.48 }, backgroundPosition: { duration: 12, repeat: Infinity, ease: 'easeInOut' } }} className="max-w-full bg-gradient-to-r from-white via-signal-500 to-teal-300 bg-[length:200%_100%] bg-clip-text px-2 pb-2 font-display text-[clamp(2.65rem,11vw,12rem)] font-semibold leading-[1.06] tracking-[-0.045em] text-transparent sm:leading-[0.98] sm:tracking-[-0.06em]">
        {t('homeHeroTitle')}
      </m.h1>
      <m.p initial={reducedMotion ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} onAnimationComplete={onContentReady} transition={{ duration: 0.42, delay: 0.08 }} className="mt-4 font-display text-xl italic text-signal-500 sm:mt-5 sm:text-3xl lg:text-4xl">{t('tagline')}</m.p>
      <m.p initial={reducedMotion ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.42, delay: 0.12 }} className="mt-5 w-full max-w-2xl px-2 text-sm leading-6 text-white sm:text-base sm:leading-7">
        {t('homeHeroDescriptionStart')}<span>{t('claim_heroLicensedPickups')}</span>{t('homeHeroDescriptionMiddle')}<span>{t('claim_heroCertifiedSupplies')}</span>{t('homeHeroDescriptionEnd')}
      </m.p>
      <m.div initial={reducedMotion ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: 0.17 }} className="mt-7 flex w-full max-w-3xl flex-wrap items-center justify-center gap-3">
        {scrollActions.map(({ label, target, icon, color }) => <Button
          key={target}
          type="button"
          variant="glass"
          size="md"
          onClick={() => scrollToSection(target)}
          className="group min-h-12 gap-3 rounded-2xl border-white/30 bg-ink-900/45 px-5 text-sm shadow-[0_8px_24px_rgba(0,0,0,0.18)] backdrop-blur-md hover:border-white/60 hover:bg-white/15 hover:shadow-[0_14px_34px_rgba(0,0,0,0.28)] focus-visible:ring-offset-ink-900 sm:min-h-14 sm:px-6"
        ><FontAwesomeIcon icon={icon} aria-hidden="true" className={`${color} transition-transform duration-200 group-hover:-rotate-6 group-hover:scale-110 motion-reduce:transition-none`} />{t(label)}<FontAwesomeIcon icon={faArrowDown} aria-hidden="true" className="text-signal-500 transition-transform duration-200 group-hover:translate-y-1 motion-reduce:transition-none" /></Button>)}
      </m.div>
    </Container>
    <div className="absolute inset-x-0 bottom-6 z-10 flex items-center justify-center" aria-hidden="true">
      <m.span animate={reducedMotion ? undefined : { y: [0, 7, 0] }} transition={reducedMotion ? undefined : { duration: 1.5, repeat: Infinity, ease: 'easeInOut' }} className="h-2 w-2 rounded-full bg-signal-500 shadow-[0_0_16px_rgba(244,191,47,0.9)]" />
    </div>
    <div aria-hidden="true" className="hazard-divider absolute inset-x-0 bottom-0 z-20 h-2" />
  </section>;
}

export { AiLauncher } from '../../components/assistant/AiAssistant';
