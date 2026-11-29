import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faArrowRight, faCalendarCheck, faFileCircleCheck, faShield } from '@fortawesome/free-solid-svg-icons';
import { aboutMilestones, aboutPillars, aboutStory, claim_aboutBuiltInEgypt } from '../../content/about';
import { teamMembers } from '../../content/team';
import { t } from '../../lib/i18n';
import { Breadcrumbs } from '../../components/ui/Breadcrumbs';
import { Container } from '../../components/ui/Container';
import { CtaSection } from './HomeSections';
import { LogoMark } from '../../components/brand/LogoMark';
import { Reveal, RevealGroup, RevealItem } from '../../lib/motion/primitives';

const pillarIcons = [faFileCircleCheck, faShield, faCalendarCheck] as const;

function TeamPortrait({ name, portrait }: { name: string; portrait?: string }) {
  if (portrait) return <img src={portrait} alt={name} loading="lazy" decoding="async" className="aspect-[4/5] w-full rounded-2xl bg-mist-100 object-cover" />;
  return <div className="grid aspect-[4/5] w-full place-items-center overflow-hidden rounded-2xl bg-mist-100" aria-hidden="true">
    <svg viewBox="0 0 160 200" role="presentation" className="h-full w-full text-slate-500/50">
      <circle cx="80" cy="66" r="31" fill="currentColor" />
      <path d="M26 190c4-42 24-65 54-65s50 23 54 65H26Z" fill="currentColor" />
    </svg>
  </div>;
}

export function AboutPage() {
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
            <p>{aboutStory.claim_aboutStoryBeginning}</p>
            <p>{aboutStory.claim_aboutObservedGaps}</p>
            <p>{aboutStory.claim_aboutProductDescription}</p>
          </div>
        </div>

        <div className="mt-10 grid gap-4 sm:mt-14 lg:grid-cols-[1.8fr_0.8fr]">
          <figure className="group relative aspect-[16/9] w-full overflow-hidden rounded-3xl bg-sky-100 shadow-[0_24px_60px_-28px_rgba(11,38,45,0.45)]">
            <img src="/media/about-earth-bag.png" alt={t('aboutPhotoAlt')} width="1870" height="973" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover object-center transition-transform duration-700 ease-out group-hover:scale-[1.045] motion-reduce:transition-none" />
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink-900/35 via-transparent to-white/10 opacity-60 transition-opacity duration-500 group-hover:opacity-90 motion-reduce:transition-none" />
            <div aria-hidden="true" className="pointer-events-none absolute bottom-5 left-5 flex h-14 w-14 items-center justify-center rounded-2xl border border-white/50 bg-white/20 text-white shadow-lg backdrop-blur-sm transition-transform duration-500 group-hover:-translate-y-1 group-hover:rotate-12 motion-reduce:transform-none motion-reduce:transition-none"><LogoMark className="h-9 w-9" /></div>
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

    <section aria-labelledby="about-team-title" className="py-14 sm:py-18 lg:py-20">
      <Container>
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-teal-700">{t('aboutTeamEyebrow')}</p>
            <h2 id="about-team-title" className="mt-3 font-display text-3xl font-semibold leading-tight tracking-[-0.04em] sm:text-4xl">{t('aboutTeamHeading')}</h2>
            <p className="mt-3 max-w-lg text-sm leading-6 text-slate-500">{t('claim_aboutTeamIntro')}</p>
          </div>
          <span className="inline-flex w-fit items-center rounded-full border border-mist-100 bg-white-50 px-4 py-2 font-mono text-[9px] font-semibold uppercase tracking-[0.12em] text-slate-500">
            <span aria-hidden="true" className="mr-2 h-2 w-2 rounded-full bg-signal-500" />{t(claim_aboutBuiltInEgypt)}
          </span>
        </div>
        <RevealGroup stagger={0.08} className="mt-8 grid gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
          {teamMembers.map((member) => <RevealItem key={member.id}><article data-testid="about-team-member" tabIndex={0} className="group min-w-0 rounded-2xl outline-none transition-transform duration-300 hover:-translate-y-1 focus-visible:ring-2 focus-visible:ring-signal-500 focus-visible:ring-offset-4 motion-reduce:transform-none motion-reduce:transition-none">
            <div className="relative isolate overflow-hidden rounded-2xl">
              <div className="transition-transform duration-500 group-hover:scale-[1.04] group-focus-within:scale-[1.04] motion-reduce:transition-none"><TeamPortrait name={member.name} portrait={member.portrait} /></div>
              <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 bg-ink-900/80 p-4 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:opacity-100 motion-reduce:transition-none">
                <span className="min-w-0 text-white">
                  <span className="block font-display text-lg font-semibold leading-tight">{member.name}</span>
                  {member.isLead && <span className="mt-1 block font-mono text-[9px] font-bold uppercase tracking-wider text-signal-500">{t('aboutTeamLeader')}</span>}
                </span>
                {member.linkedin && member.linkedin !== '#' && <a href={member.linkedin} target="_blank" rel="noopener noreferrer" aria-label={t('aboutTeamLinkedIn').replace('{name}', member.name)} className="pointer-events-auto grid h-10 w-10 place-items-center rounded-full bg-white text-sm font-bold text-ink-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500">in</a>}
              </div>
              {member.isLead && <span className="sr-only">{t('aboutTeamLeader')}</span>}
            </div>
            <h3 className="mt-3 font-display text-lg font-semibold">{member.name}</h3>
          </article></RevealItem>)}
        </RevealGroup>
      </Container>
    </section>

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
    />
  </div>;
}
