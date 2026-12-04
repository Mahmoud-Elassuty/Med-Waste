import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faArrowRight, faCalendarCheck, faFileCircleCheck, faShield } from '@fortawesome/free-solid-svg-icons';
import { aboutMilestones, aboutPillars, aboutStory } from '../../content/about';
import { t } from '../../lib/i18n';
import { Breadcrumbs } from '../../components/ui/Breadcrumbs';
import { Container } from '../../components/ui/Container';
import { CtaSection } from './HomeSections';
import { LogoMark } from '../../components/brand/LogoMark';
import { Reveal, RevealGroup, RevealItem } from '../../lib/motion/primitives';
import { TeamShowcase } from './TeamShowcase';
import { useLocale } from '../../lib/i18n/LocaleProvider';
import { localizeAboutStory } from '../../lib/i18n/localizeContent';

const pillarIcons = [faFileCircleCheck, faShield, faCalendarCheck] as const;

export function AboutPage() {
  const { locale } = useLocale();
  return <div className="overflow-hidden bg-white text-ink-900">
    <section className="relative isolate overflow-hidden bg-[radial-gradient(circle_at_88%_12%,rgba(246,198,37,0.16),transparent_28%),radial-gradient(circle_at_8%_78%,rgba(33,120,111,0.09),transparent_34%)] py-10 sm:py-14 lg:py-16">
      <div aria-hidden="true" className="pointer-events-none absolute -right-20 top-10 h-80 w-80 rounded-full border border-teal-700/10 sm:h-[30rem] sm:w-[30rem]" />
      <Container>
        <Breadcrumbs label={t('aboutBreadcrumbLabel')} items={[
          { label: t('aboutBreadcrumbHome'), to: '/' },
          { label: t('aboutBreadcrumbCurrent') },
        ]} />
        <div className="mt-10 grid gap-8 lg:mt-14 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16">
          <Reveal mount>
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-teal-700">{t('aboutEyebrow')}</p>
            <h1 className="mt-4 max-w-2xl font-display text-[clamp(2.5rem,5vw,4.5rem)] font-semibold leading-[0.98] tracking-[-0.055em]">
              {t('claim_aboutHeadingStart')} <em className="text-teal-700">{t('aboutHeadingAccent')}</em>
            </h1>
            <div aria-hidden="true" className="mt-7 flex items-center gap-3"><span className="h-1 w-20 rounded-full bg-signal-500" /><span className="h-1 w-4 rounded-full bg-teal-700" /><span className="h-1 w-2 rounded-full bg-teal-700/40" /></div>
          </Reveal>
          <div className="grid content-start gap-5 text-sm leading-7 text-slate-500 sm:text-base">
            <p>{localizeAboutStory('claim_aboutStoryBeginning', aboutStory.claim_aboutStoryBeginning, locale)}</p>
            <p>{localizeAboutStory('claim_aboutObservedGaps', aboutStory.claim_aboutObservedGaps, locale)}</p>
            <p>{localizeAboutStory('claim_aboutProductDescription', aboutStory.claim_aboutProductDescription, locale)}</p>
          </div>
        </div>

        <div className="mt-10 grid gap-4 sm:mt-14 lg:grid-cols-[1.8fr_0.8fr]">
          <figure className="group relative aspect-[16/9] w-full overflow-hidden rounded-3xl bg-sky-100 shadow-[0_24px_60px_-28px_rgba(11,38,45,0.45)]">
            <img src="/media/about-earth-bag.png" alt={t('aboutPhotoAlt')} width="1870" height="973" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover object-center transition-transform duration-700 ease-out group-hover:scale-[1.045] motion-reduce:transition-none" />
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink-900/35 via-transparent to-white/10 opacity-60 transition-opacity duration-500 group-hover:opacity-90 motion-reduce:transition-none" />
            <div aria-hidden="true" className="pointer-events-none absolute bottom-5 left-5 flex h-14 w-14 items-center justify-center rounded-2xl border border-white/80 bg-white/90 shadow-lg backdrop-blur-sm transition-transform duration-500 group-hover:-translate-y-1 group-hover:rotate-12 motion-reduce:transform-none motion-reduce:transition-none"><LogoMark className="h-10 w-10" /></div>
          </figure>
          <Reveal><aside aria-labelledby="about-milestones-title" className="relative overflow-hidden rounded-3xl border border-teal-700/10 bg-gradient-to-br from-white via-white-50 to-teal-700/10 p-5 shadow-sm sm:p-6">
            <h2 id="about-milestones-title" className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-teal-700">{t('aboutMilestonesTitle')}</h2>
            <ol className="mt-5 grid gap-5">
              {aboutMilestones.map((milestone, index) => <li key={milestone.key} className="group relative grid grid-cols-[12px_1fr] gap-3 rounded-xl p-2 transition-[background-color,transform] duration-300 hover:translate-x-1 hover:bg-white/80 motion-reduce:transform-none motion-reduce:transition-none">
                <span aria-hidden="true" className={'mt-1.5 h-2.5 w-2.5 rounded-full ring-4 ring-white ' + (index === 2 ? 'bg-signal-500' : 'bg-teal-700')} />
                <div>
                  <h3 className="text-sm font-semibold">{t(milestone.labelKey)}</h3>
                  <p className="mt-1 text-xs leading-5 text-slate-500">{t(milestone.detailKey)}</p>
                </div>
              </li>)}
            </ol>
          </aside></Reveal>
        </div>
      </Container>
    </section>

    <section aria-labelledby="about-pillars-title" className="relative bg-white-50 py-14 sm:py-18 lg:py-20">
      <Container>
        <div className="grid gap-5 md:grid-cols-2 md:items-end md:gap-10">
          <div>
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-teal-700">{t('aboutPillarsEyebrow')}</p>
            <h2 id="about-pillars-title" className="mt-3 max-w-lg font-display text-3xl font-semibold leading-tight tracking-[-0.04em] sm:text-4xl">{t('aboutPillarsHeading')}</h2>
          </div>
          <p className="max-w-xl text-sm leading-6 text-slate-500">{t('claim_aboutPillarsIntro')}</p>
        </div>
        <RevealGroup className="mt-8 grid gap-4 md:grid-cols-3">
          {aboutPillars.map((pillar, index) => <RevealItem key={pillar.key}><article className="group relative grid content-start overflow-hidden rounded-3xl border border-mist-100 bg-white p-5 shadow-sm transition-[transform,box-shadow,border-color] duration-300 hover:-translate-y-2 hover:border-teal-700/30 hover:shadow-[0_20px_42px_-24px_rgba(11,38,45,0.4)] motion-reduce:transform-none motion-reduce:transition-none sm:p-6">
            <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1 origin-left scale-x-0 bg-gradient-to-r from-teal-700 via-signal-500 to-teal-700 transition-transform duration-500 group-hover:scale-x-100 motion-reduce:transition-none" />
            <div className="flex items-center justify-between">
              <span className="grid h-10 w-10 place-items-center rounded-xl border border-mist-100 text-teal-700 transition-[transform,background-color,color] duration-300 group-hover:rotate-[-8deg] group-hover:bg-teal-700 group-hover:text-white motion-reduce:transform-none motion-reduce:transition-none"><FontAwesomeIcon aria-hidden="true" icon={pillarIcons[index] ?? faShield} /></span>
              <span className="font-mono text-[9px] text-slate-500">{String(index + 1).padStart(2, '0')}</span>
            </div>
            <h3 className="mt-6 font-display text-xl font-semibold">{t(pillar.titleKey)}</h3>
            <p className="mt-3 min-h-16 text-sm leading-6 text-slate-500">{t(pillar.descriptionKey)}</p>
            <p className="mt-5 border-t border-mist-100 pt-4 font-mono text-[9px] font-semibold tracking-[0.12em] text-teal-700">{t(pillar.tagKey)}</p>
          </article></RevealItem>)}
        </RevealGroup>
      </Container>
    </section>

    <TeamShowcase />

    <div className="bg-white pt-12 sm:pt-16">
    <CtaSection
      sectionId="about-team-cta"
      headingId="about-team-cta-heading"
      eyebrowKey="aboutCtaEyebrow"
      headingKey="aboutCtaHeading"
      lineKey={null}
      primaryLabelKey="navGetStarted"
      primaryTo="/register"
      primaryTrailingIcon={faArrowRight}
      secondaryLabelKey="aboutCtaContact"
      secondaryTo="/contact"
      tone="light"
    />
    </div>
  </div>;
}
