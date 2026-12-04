import { useState } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faArrowLeft, faArrowRight, faDiagramProject, faEnvelope, faGlobe } from '@fortawesome/free-solid-svg-icons';
import { faGithub, faLinkedinIn } from '@fortawesome/free-brands-svg-icons';
import { AnimatePresence, m, useReducedMotion } from 'motion/react';
import { claim_aboutBuiltInEgypt } from '../../content/about';
import { teamMembers, type TeamMember } from '../../content/team';
import { t } from '../../lib/i18n';
import { Container } from '../../components/ui/Container';
import { Wordmark } from '../../components/brand/Wordmark';
import { useLocale } from '../../lib/i18n/LocaleProvider';
import { localizeTeamMember } from '../../lib/i18n/localizeContent';

function SocialLinks({ member }: { member: TeamMember }) {
  const links = [
    member.linkedin && { href: member.linkedin, label: t('aboutTeamLinkedIn').replace('{name}', member.name), icon: faLinkedinIn },
    member.email && { href: `mailto:${member.email}`, label: t('teamEmailNamed').replace('{name}', member.name), icon: faEnvelope },
    member.github && { href: member.github, label: t('teamGitHubNamed').replace('{name}', member.name), icon: faGithub },
    member.portfolio && { href: member.portfolio, label: t('teamPortfolioNamed').replace('{name}', member.name), icon: faGlobe },
  ].filter((link): link is { href: string; label: string; icon: typeof faGithub } => Boolean(link));

  return <div className="flex items-center gap-2 lg:flex-col" aria-label={t('teamLinksNamed').replace('{name}', member.name)}>
    {links.map((link) => <a key={link.label} href={link.href} target={link.href.startsWith('mailto:') ? undefined : '_blank'} rel={link.href.startsWith('mailto:') ? undefined : 'noopener noreferrer'} aria-label={link.label} className="grid h-11 w-11 place-items-center rounded-full border border-white/25 bg-white/[0.04] text-white transition-[background-color,border-color,color,transform] duration-300 hover:-translate-y-1 hover:border-signal-500 hover:bg-signal-500 hover:text-ink-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500 motion-reduce:transform-none"><FontAwesomeIcon aria-hidden="true" icon={link.icon} /></a>)}
  </div>;
}

export function TeamShowcase() {
  const { locale } = useLocale();
  const [activeIndex, setActiveIndex] = useState(0);
  const [direction, setDirection] = useState(1);
  const reducedMotion = useReducedMotion();
  const active = localizeTeamMember(teamMembers[activeIndex]!, locale);
  const previous = teamMembers[(activeIndex - 1 + teamMembers.length) % teamMembers.length]!;
  const next = teamMembers[(activeIndex + 1) % teamMembers.length]!;

  const showMember = (index: number, nextDirection: number) => {
    setDirection(nextDirection);
    setActiveIndex((index + teamMembers.length) % teamMembers.length);
  };

  return <section dir="ltr" aria-labelledby="about-team-title" className="bg-white text-ink-900">
    <Container className="py-6 text-center sm:py-16">
      <p className="font-mono text-[11px] font-bold uppercase tracking-[0.24em] text-teal-700">{t('aboutTeamEyebrow')}</p>
      <h2 id="about-team-title" aria-label={t('aboutTeamHeading')} dir={locale === 'ar' ? 'rtl' : 'ltr'} className="mt-3 font-display text-3xl font-semibold tracking-[-0.04em] sm:text-4xl">{locale === 'ar' ? <>تعرف على فريق <Wordmark className="mx-1 align-middle text-3xl sm:text-4xl" /></> : t('aboutTeamHeading')}</h2>
      <p className="mx-auto mt-3 hidden max-w-lg text-sm leading-6 text-slate-500 sm:block">{t('claim_aboutTeamIntro')}</p>
      <span aria-hidden="true" className="mx-auto mt-3 block h-0.5 w-16 bg-signal-500 sm:mt-5" />
    </Container>

    <div className="relative isolate overflow-hidden bg-ink-900 text-white">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_32%,rgba(39,173,163,0.13),transparent_38%),radial-gradient(circle_at_8%_82%,rgba(246,198,37,0.06),transparent_32%)]" />
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-teal-700 via-signal-500 to-teal-700" />
      <span aria-hidden="true" className="pointer-events-none absolute left-1/2 top-8 hidden -translate-x-1/2 whitespace-nowrap font-display text-[clamp(7rem,17vw,18rem)] font-black uppercase leading-none tracking-[-0.095em] text-white/[0.055] lg:block">{t('aboutTeamBackdrop')}</span>

      <Container className="relative max-w-[1500px] pb-4 pt-5 sm:pb-8 sm:pt-14 lg:min-h-[760px] lg:pb-0 lg:pt-0">
        <AnimatePresence mode="wait" initial={false}>
          <m.article
            key={active.id}
            data-testid="about-team-member"
            aria-live="polite"
            initial={reducedMotion ? false : { opacity: 0, x: direction * 34 }}
            animate={{ opacity: 1, x: 0 }}
            exit={reducedMotion ? undefined : { opacity: 0, x: direction * -22 }}
            transition={{ duration: reducedMotion ? 0 : 0.44, ease: [0.22, 1, 0.36, 1] }}
            className="relative grid gap-4 pb-4 sm:gap-7 sm:pb-8 lg:min-h-[760px] lg:block"
          >
            <div className="relative z-10 order-2 max-w-xl lg:absolute lg:bottom-36 lg:left-0 lg:w-[28%] lg:max-w-[350px]">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.22em] text-teal-300">{t('aboutTeamEyebrow')}</p>
              {(active.isLead || active.isProjectManager) && <div className="mt-2 flex flex-wrap items-center gap-2 sm:mt-4">
                {active.isLead && <span className="inline-flex items-center gap-2 rounded-full border border-signal-500/50 bg-signal-500/10 px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.13em] text-signal-500"><span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-signal-500" />{t('aboutTeamLeader')}</span>}
                {active.isProjectManager && <span className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-signal-500 to-amber-300 px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-ink-900 shadow-[0_5px_20px_rgba(246,198,37,0.22)]"><FontAwesomeIcon aria-hidden="true" icon={faDiagramProject} />{t('aboutProjectManager')}</span>}
              </div>}
              <h3 className="mt-2 font-display text-[clamp(2rem,4.2vw,4.8rem)] font-semibold leading-[0.95] tracking-[-0.055em] sm:mt-4">{active.name}</h3>
              <p className="mt-2 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-teal-300 sm:mt-3 sm:text-[11px]">{active.title}</p>
              <span aria-hidden="true" className="mt-5 hidden h-0.5 w-16 bg-signal-500 sm:block" />
              <p className="mt-5 hidden text-sm leading-6 text-white/75 sm:block">{active.bio}</p>
            </div>

            <button type="button" onClick={() => showMember(activeIndex - 1, -1)} aria-label={t('teamPreviousNamed').replace('{name}', previous.name)} className="group absolute bottom-[15%] left-[25%] hidden w-[11%] overflow-hidden rounded-2xl border border-white/15 bg-white/5 shadow-lg transition-[opacity,transform] duration-300 hover:-translate-y-2 hover:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500 motion-reduce:transform-none xl:block">
              <img src={previous.portrait} alt="" loading="lazy" decoding="async" className="aspect-[3/4] w-full object-cover opacity-55 transition-opacity group-hover:opacity-100" />
            </button>

            <div className="relative z-10 order-1 mx-auto w-full max-w-[min(54vw,240px)] sm:max-w-[430px] lg:absolute lg:left-1/2 lg:top-1/2 lg:w-[32%] lg:max-w-none lg:-translate-x-1/2 lg:-translate-y-1/2">
              <div aria-hidden="true" className="absolute -inset-2 rounded-[2rem] border border-teal-300/20" />
              <div className="relative overflow-hidden rounded-[1.5rem] border border-white/15 bg-teal-700/20 shadow-[0_32px_80px_-30px_rgba(0,0,0,0.75)]">
                <img src={active.portrait} alt={active.name} loading="lazy" decoding="async" className="aspect-[3/4] w-full object-cover object-center" />
              </div>
            </div>

            <button type="button" onClick={() => showMember(activeIndex + 1, 1)} aria-label={t('teamNextNamed').replace('{name}', next.name)} className="group absolute bottom-[15%] right-[10%] hidden w-[14%] overflow-hidden rounded-2xl border border-white/15 bg-white/5 shadow-lg transition-[opacity,transform] duration-300 hover:-translate-y-2 hover:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500 motion-reduce:transform-none lg:block">
              <img src={next.portrait} alt="" loading="lazy" decoding="async" className="aspect-[3/4] w-full object-cover opacity-55 transition-opacity group-hover:opacity-100" />
            </button>

            <div className="relative z-20 order-3 lg:absolute lg:right-0 lg:top-1/2 lg:-translate-y-1/2"><SocialLinks member={active} /></div>
          </m.article>
        </AnimatePresence>

        <div className="relative z-20 flex flex-wrap items-center justify-between gap-3 border-t border-white/15 pt-3 sm:gap-5 sm:pt-6 lg:absolute lg:bottom-10 lg:left-5 lg:right-5 lg:border-0 lg:pt-0 xl:left-6 xl:right-6">
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => showMember(activeIndex - 1, -1)} aria-label={t('aboutPreviousMember')} className="grid h-12 w-12 place-items-center rounded-full border border-white/25 text-white transition-colors hover:border-signal-500 hover:bg-signal-500 hover:text-ink-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500"><FontAwesomeIcon aria-hidden="true" icon={faArrowLeft} /></button>
            <button type="button" onClick={() => showMember(activeIndex + 1, 1)} aria-label={t('aboutNextMember')} className="grid h-12 w-12 place-items-center rounded-full border border-white/25 text-white transition-colors hover:border-signal-500 hover:bg-signal-500 hover:text-ink-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500"><FontAwesomeIcon aria-hidden="true" icon={faArrowRight} /></button>
            <span className="ml-2 font-mono text-xs tracking-[0.15em] text-white/55"><span className="text-signal-500">{String(activeIndex + 1).padStart(2, '0')}</span> / {String(teamMembers.length).padStart(2, '0')}</span>
          </div>
          <div className="flex flex-wrap items-center gap-2" aria-label={t('aboutChooseMember')}>
            {teamMembers.map((member, index) => <button key={member.id} type="button" onClick={() => showMember(index, index >= activeIndex ? 1 : -1)} aria-label={t('teamShowNamed').replace('{name}', member.name)} aria-current={index === activeIndex ? 'true' : undefined} className={`h-2 rounded-full transition-[width,background-color] duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500 focus-visible:ring-offset-2 focus-visible:ring-offset-ink-900 ${index === activeIndex ? 'w-8 bg-teal-300' : 'w-2 bg-white/35 hover:bg-white/75'}`} />)}
          </div>
          <span className="hidden rounded-full border border-teal-300/25 px-3 py-1.5 font-mono text-[9px] uppercase tracking-[0.12em] text-teal-300 lg:inline-block">{t(claim_aboutBuiltInEgypt)}</span>
        </div>
      </Container>
    </div>
  </section>;
}
