import { useEffect, useRef, useState } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faArrowDown, faRobot } from '@fortawesome/free-solid-svg-icons';
import { Button } from '../../components/ui/Button';
import { Container } from '../../components/ui/Container';
import { t } from '../../lib/i18n';

const heroMp4 = '/media/hero.mp4';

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
    <div data-testid="hero-gradient-fallback" className="pointer-events-none absolute inset-0 bg-gradient-to-br from-ink-900 via-ink-900 to-teal-700" />
    {videoAllowed && !videoFailed && <video
      ref={videoRef}
      data-testid="hero-video"
      autoPlay
      muted
      loop
      playsInline
      preload="auto"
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

export function HeroSection() {
  const scrollActions = [
    { label: 'navPackages', target: 'packages' },
    { label: 'navShop', target: 'shop' },
    { label: 'navWasteGuide', target: 'waste-guide' },
  ] as const;

  return <section id="top" aria-labelledby="home-hero-heading" className="relative isolate grid w-full overflow-hidden bg-ink-900" style={{ height: 'calc(100svh - 5rem)', minHeight: '24rem' }}>
    <HeroBackground />
    <Container className="relative z-10 flex min-h-0 flex-col items-center justify-center pb-20 pt-20 text-center text-white">
      <p className="mb-4 max-w-full font-mono text-[10px] font-medium uppercase tracking-[0.2em] text-mist-100 sm:text-xs">{t('homeHeroEyebrow')}</p>
      <h1 id="home-hero-heading" className="max-w-full font-display text-[clamp(3.5rem,13vw,12rem)] font-semibold leading-[0.88] tracking-[-0.07em] text-white">{t('homeHeroTitle')}</h1>
      <p className="mt-4 font-display text-xl italic text-signal-500 sm:mt-5 sm:text-3xl lg:text-4xl">{t('tagline')}</p>
      <p className="mt-5 w-full max-w-2xl px-2 text-sm leading-6 text-white sm:text-base sm:leading-7">
        {t('homeHeroDescriptionStart')}<span>{t('claim_heroLicensedPickups')}</span>{t('homeHeroDescriptionMiddle')}<span>{t('claim_heroCertifiedSupplies')}</span>{t('homeHeroDescriptionEnd')}
      </p>
      <div className="mt-7 flex w-full max-w-2xl flex-wrap items-center justify-center gap-3">
        {scrollActions.map(({ label, target }) => <Button
          key={target}
          type="button"
          variant="glass"
          size="md"
          trailingIcon={faArrowDown}
          onClick={() => scrollToSection(target)}
          className="border-white/20 bg-white/10 px-5 text-sm backdrop-blur-md focus-visible:ring-offset-ink-900"
        >{t(label)}</Button>)}
      </div>
    </Container>
    <div className="absolute inset-x-0 bottom-8 z-10 flex items-center justify-center gap-3 font-mono text-[9px] uppercase tracking-[0.2em] text-white/80" aria-hidden="true">
      <span>{t('homeHeroScrollHint')}</span><span className="h-px w-8 bg-signal-500" />
    </div>
    <div aria-hidden="true" className="hazard-divider absolute inset-x-0 bottom-0 z-20 h-2" />
  </section>;
}

export function AiLauncher() {
  const [footerVisible, setFooterVisible] = useState(false);
  const enabled = import.meta.env.VITE_FEATURE_AI === 'true';

  useEffect(() => {
    if (!enabled) return;
    const footer = document.querySelector('footer');
    if (!footer) return;

    if (typeof IntersectionObserver !== 'undefined') {
      const observer = new IntersectionObserver(([entry]) => setFooterVisible(Boolean(entry?.isIntersecting)));
      observer.observe(footer);
      return () => observer.disconnect();
    }

    const update = () => setFooterVisible(footer.getBoundingClientRect().top < window.innerHeight);
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [enabled]);

  if (!enabled || footerVisible) return null;
  return <button type="button" aria-label={t('homeAiLauncher')} className="ai-launcher fixed z-30 grid h-14 w-14 place-items-center rounded-full border border-white/30 bg-ink-900 text-signal-500 shadow-lg transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500 focus-visible:ring-offset-2 focus-visible:ring-offset-white-50 motion-reduce:transition-none">
    <FontAwesomeIcon icon={faRobot} aria-hidden="true" />
  </button>;
}
