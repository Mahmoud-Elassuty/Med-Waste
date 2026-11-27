import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faArrowRight, faCalendarCheck, faFileCircleCheck, faShield } from '@fortawesome/free-solid-svg-icons';
import { aboutMilestones, aboutPillars, aboutStory, claim_aboutBuiltInEgypt } from '../../content/about';
import { teamMembers } from '../../content/team';
import { t } from '../../lib/i18n';
import { Breadcrumbs } from '../../components/ui/Breadcrumbs';
import { Container } from '../../components/ui/Container';
import { CtaSection } from './HomeSections';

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
  return <div className="bg-white text-ink-900">
    <section className="py-10 sm:py-14 lg:py-16">
      <Container>
        <Breadcrumbs label={t('aboutBreadcrumbLabel')} items={[
          { label: t('aboutBreadcrumbHome'), to: '/' },
          { label: t('aboutBreadcrumbCurrent') },
        ]} />
        <div className="mt-10 grid gap-8 lg:mt-14 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16">
          <div>
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-teal-700">{t('aboutEyebrow')}</p>
            <h1 className="mt-4 max-w-2xl font-display text-[clamp(2.5rem,5vw,4.5rem)] font-semibold leading-[0.98] tracking-[-0.055em]">
              {t('claim_aboutHeadingStart')} <em className="text-teal-700">{t('aboutHeadingAccent')}</em>
            </h1>
          </div>
          <div className="grid content-start gap-5 text-sm leading-7 text-slate-500 sm:text-base">
            <p>{aboutStory.claim_aboutStoryBeginning}</p>
            <p>{aboutStory.claim_aboutObservedGaps}</p>
            <p>{aboutStory.claim_aboutProductDescription}</p>
          </div>
        </div>

        <div className="mt-10 grid gap-4 sm:mt-14 lg:grid-cols-[1.8fr_0.8fr]">
          <figure className="relative aspect-[16/9] w-full overflow-hidden rounded-3xl bg-mist-100">
            <img src="/media/hero-poster.jpg" alt={t('aboutPhotoAlt')} width="2048" height="1152" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-contain object-center" />
          </figure>
          <aside aria-labelledby="about-milestones-title" className="rounded-3xl border border-mist-100 bg-white-50 p-5 sm:p-6">
            <h2 id="about-milestones-title" className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-teal-700">{t('aboutMilestonesTitle')}</h2>
            <ol className="mt-5 grid gap-5">
              {aboutMilestones.map((milestone, index) => <li key={milestone.key} className="relative grid grid-cols-[12px_1fr] gap-3">
                <span aria-hidden="true" className={'mt-1.5 h-2.5 w-2.5 rounded-full ' + (index === 2 ? 'bg-signal-500' : 'bg-teal-700')} />
                <div>
                  <h3 className="text-sm font-semibold">{t(milestone.labelKey)}</h3>
                  <p className="mt-1 text-xs leading-5 text-slate-500">{t(milestone.detailKey)}</p>
                </div>
              </li>)}
            </ol>
          </aside>
        </div>
      </Container>
    </section>

    <section aria-labelledby="about-pillars-title" className="bg-white-50 py-14 sm:py-18 lg:py-20">
      <Container>
        <div className="grid gap-5 md:grid-cols-2 md:items-end md:gap-10">
          <div>
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-teal-700">{t('aboutPillarsEyebrow')}</p>
            <h2 id="about-pillars-title" className="mt-3 max-w-lg font-display text-3xl font-semibold leading-tight tracking-[-0.04em] sm:text-4xl">{t('aboutPillarsHeading')}</h2>
          </div>
          <p className="max-w-xl text-sm leading-6 text-slate-500">{t('claim_aboutPillarsIntro')}</p>
        </div>
        <div aria-label={t('aboutPillarsListLabel')} className="mt-8 grid gap-4 md:grid-cols-3">
          {aboutPillars.map((pillar, index) => <article key={pillar.key} className="grid content-start rounded-3xl border border-mist-100 bg-white p-5 sm:p-6">
            <div className="flex items-center justify-between">
              <span className="grid h-10 w-10 place-items-center rounded-xl border border-mist-100 text-teal-700"><FontAwesomeIcon aria-hidden="true" icon={pillarIcons[index] ?? faShield} /></span>
              <span className="font-mono text-[9px] text-slate-500">{String(index + 1).padStart(2, '0')}</span>
            </div>
            <h3 className="mt-6 font-display text-xl font-semibold">{t(pillar.titleKey)}</h3>
            <p className="mt-3 min-h-16 text-sm leading-6 text-slate-500">{t(pillar.descriptionKey)}</p>
            <p className="mt-5 border-t border-mist-100 pt-4 font-mono text-[9px] font-semibold tracking-[0.12em] text-teal-700">{t(pillar.tagKey)}</p>
          </article>)}
        </div>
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
        <div aria-label={t('aboutTeamListLabel')} className="mt-8 grid gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
          {teamMembers.map((member) => <article key={member.id} data-testid="about-team-member" tabIndex={0} className="group min-w-0 rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-signal-500 focus-visible:ring-offset-4">
            <div className="relative isolate overflow-hidden rounded-2xl">
              <TeamPortrait name={member.name} portrait={member.portrait} />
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
          </article>)}
        </div>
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
