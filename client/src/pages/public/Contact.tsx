import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faArrowRight, faCircleCheck, faEnvelope, faLocationDot, faPhone, faQrcode } from '@fortawesome/free-solid-svg-icons';
import { faFacebookF, faLinkedinIn, faWhatsapp } from '@fortawesome/free-brands-svg-icons';
import { Link, useSearchParams } from 'react-router-dom';
import { site } from '../../content/site';
import { useAuth } from '../../lib/auth/AuthProvider';
import { ApiError } from '../../lib/api';
import { useCreateInquiry, useProfile } from '../../hooks';
import { t, type TranslationKey } from '../../lib/i18n';
import { createInquiryInputSchema } from '@medwaste/shared';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Textarea } from '../../components/ui/Textarea';
import { LogoMark } from '../../components/brand/LogoMark';
import { Presence, Reveal } from '../../lib/motion/primitives';

const topicValues = ['pickups', 'packages', 'shop', 'partnership', 'other'] as const;
type ContactTopic = (typeof topicValues)[number];
type ContactFormValues = { name: string; facility: string; email: string; phone: string; topic: ContactTopic; message: string; website: string };
const topicLabels: Record<ContactTopic, TranslationKey> = {
  pickups: 'contactTopicPickups',
  packages: 'contactTopicPackages',
  shop: 'contactTopicShop',
  partnership: 'contactTopicPartnership',
  other: 'contactTopicOther',
};
const tileMotionClass = 'transition-[transform,box-shadow] duration-200 hover:-translate-y-1 hover:shadow-lg focus-within:-translate-y-1 focus-within:shadow-lg motion-reduce:transition-none motion-reduce:hover:translate-y-0 motion-reduce:focus-within:translate-y-0';
const contactFormSchema = createInquiryInputSchema.omit({ subject: true, type: true }).extend({
  facility: z.string().trim().min(2).max(120),
  phone: createInquiryInputSchema.shape.phone.or(z.literal('')),
  topic: z.enum(topicValues),
  message: z.string().trim().min(10).max(2000),
  website: z.string().optional(),
}).strict();

function topicFromQuery(value: string | null): ContactTopic {
  return topicValues.find((topic) => topic === value) ?? 'pickups';
}

function contactFieldMessage(field: keyof ContactFormValues): string {
  if (field === 'name') return t('contactNameInvalid');
  if (field === 'facility') return t('contactFacilityInvalid');
  if (field === 'email') return t('contactEmailInvalid');
  if (field === 'phone') return t('contactPhoneInvalid');
  if (field === 'topic') return t('contactTopicInvalid');
  return t('contactMessageInvalid');
}

function isConfigured(value: string): boolean {
  return Boolean(value.trim() && value.trim() !== '#' && !/example\.(com|org|net)|0000|placeholder/i.test(value));
}

function TileLink({ href, children, label }: { href?: string; children: ReactNode; label: string }) {
  if (!href) return <div aria-label={label} className="flex h-full flex-col">{children}</div>;
  return <a href={href} aria-label={label} className="group flex h-full flex-col rounded-[inherit] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500 focus-visible:ring-offset-2">{children}</a>;
}

export function ContactPage() {
  const [searchParams] = useSearchParams();
  const { user, status } = useAuth();
  const profileQuery = useProfile(status === 'authenticated' && user?.role === 'customer');
  const createInquiry = useCreateInquiry();
  const summaryRef = useRef<HTMLDivElement>(null);
  const successRef = useRef<HTMLDivElement>(null);
  const [success, setSuccess] = useState(false);
  const initialTopic = topicFromQuery(searchParams.get('topic'));
  const { register, handleSubmit, setError, clearErrors, setValue, reset, watch, formState } = useForm<ContactFormValues>({
    defaultValues: { name: '', facility: '', email: '', phone: '', topic: initialTopic, message: '', website: '' },
  });
  const selectedTopic = watch('topic');
  const fieldErrors = useMemo(() => {
    const errors: Partial<Record<keyof ContactFormValues, string>> = {};
    for (const field of ['name', 'facility', 'email', 'phone', 'topic', 'message'] as const) {
      if (formState.errors[field]) errors[field] = contactFieldMessage(field);
    }
    if (formState.errors.root?.server) errors.name = formState.errors.root.server.message;
    return errors;
  }, [formState.errors]);
  const summaryErrors = Object.values(fieldErrors).filter((value): value is string => Boolean(value));

  useEffect(() => {
    const profile = profileQuery.data;
    if (!profile) return;
    const prefill: Array<[keyof Pick<ContactFormValues, 'name' | 'facility' | 'email' | 'phone'>, string]> = [
      ['name', profile.contactName], ['facility', profile.facilityName], ['email', profile.email], ['phone', profile.phone],
    ];
    for (const [field, value] of prefill) {
      if (!formState.dirtyFields[field]) setValue(field, value, { shouldDirty: false });
    }
  }, [formState.dirtyFields, profileQuery.data, setValue]);

  useEffect(() => {
    if (summaryErrors.length) summaryRef.current?.focus();
  }, [formState.submitCount, summaryErrors.length]);
  useEffect(() => {
    if (success) successRef.current?.focus();
  }, [success]);

  const onSubmit = handleSubmit(async (values) => {
    clearErrors();
    const parsed = contactFormSchema.safeParse(values);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const field = issue.path[0];
        if (field === 'name' || field === 'facility' || field === 'email' || field === 'phone' || field === 'topic' || field === 'message') {
          setError(field, { type: 'schema', message: contactFieldMessage(field) });
        }
      }
      return;
    }
    // Honeypot submissions receive the same success state but are never sent to the API.
    if (parsed.data.website?.trim()) {
      setSuccess(true);
      return;
    }
    try {
      await createInquiry.mutateAsync({
        name: parsed.data.name,
        facility: parsed.data.facility,
        email: parsed.data.email,
        ...(parsed.data.phone ? { phone: parsed.data.phone } : {}),
        subject: t(topicLabels[parsed.data.topic]),
        type: 'contact',
        message: parsed.data.message,
      });
      setSuccess(true);
    } catch (error) {
      setError('root.server', {
        type: 'server',
        message: error instanceof ApiError && error.code === 'RATE_LIMITED' ? t('contactRateLimited') : t('contactSendFailed'),
      });
    }
  });

  const sendAnother = () => {
    reset({ name: '', facility: '', email: '', phone: '', topic: initialTopic, message: '', website: '' });
    setSuccess(false);
  };
  const phoneHref = isConfigured(site.phone) ? 'tel:' + site.phone.replace(/[^\d+]/g, '') : undefined;
  const emailHref = isConfigured(site.email) ? 'mailto:' + site.email : undefined;
  const whatsappHref = isConfigured(site.socialUrls.whatsapp) ? site.socialUrls.whatsapp : undefined;
  const days: Array<[TranslationKey, boolean]> = [
    ['packagesWeekdaySaturday', true], ['packagesWeekdaySunday', true], ['packagesWeekdayMonday', true],
    ['packagesWeekdayTuesday', true], ['packagesWeekdayWednesday', true], ['packagesWeekdayThursday', true],
    ['packagesWeekdayFriday', false],
  ];

  return <div dir="ltr" className="grid min-w-0 lg:grid-cols-2">
    <section aria-labelledby="contact-page-title" className="relative isolate overflow-hidden bg-ink-900 px-5 py-6 text-white sm:px-8 lg:min-h-[calc(100svh-5rem)] lg:px-12 lg:py-6 xl:px-20">
      <LogoMark aria-hidden="true" className="pointer-events-none absolute -bottom-20 -left-20 h-72 w-72 opacity-[0.035] sm:-bottom-24 sm:-left-24 sm:h-96 sm:w-96" />
      <div className="relative z-10 mx-auto max-w-2xl">
        <Reveal mount><p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">{t('contactEyebrow')}</p>
        <h1 id="contact-page-title" className="mt-3 max-w-xl font-display text-[clamp(2.5rem,5vw,4rem)] font-semibold leading-[1.02] tracking-[-0.045em] text-white">
          {t('contactTitleBefore')} <em className="text-signal-500">{t('contactTitleAccent')}</em>
        </h1></Reveal>

        {success ? <Presence identity="success"><div ref={successRef} role="status" tabIndex={-1} className="mt-6 rounded-2xl border border-teal-300/30 bg-teal-900/40 p-6 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500">
          <FontAwesomeIcon icon={faCircleCheck} aria-hidden="true" className="mb-3 text-2xl text-teal-300" />
          <h2 className="font-display text-2xl text-white">{t('contactSuccess')}</h2>
          <Button type="button" variant="outline" size="md" className="mt-5 border-white/40 text-white hover:bg-white/10" onClick={sendAnother}>{t('contactSendAnother')}</Button>
        </div></Presence> : <form className="mt-6 grid gap-4 [&_label]:!text-white [&_label>span]:!text-signal-500 [&_label~p]:!text-red-200 lg:mt-5 lg:gap-3" noValidate onSubmit={onSubmit}>
          {summaryErrors.length > 0 && <div ref={summaryRef} role="alert" aria-label={t('contactErrorSummary')} tabIndex={-1} className="rounded-xl border border-red-300/50 bg-red-950/30 p-4 text-sm text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500">
            <p className="font-semibold">{t('contactErrorSummary')}</p>
            <ul className="mt-2 list-inside list-disc">{summaryErrors.map((message, index) => <li key={message + '-' + index}>{message}</li>)}</ul>
          </div>}

          <div className="grid gap-x-5 gap-y-4 sm:grid-cols-2">
            <Input label={t('contactFullName')} required autoComplete="name" error={fieldErrors.name} {...register('name')} />
            <Input label={t('contactFacility')} required autoComplete="organization" error={fieldErrors.facility} {...register('facility')} />
            <Input label={t('contactEmail')} required type="email" autoComplete="email" error={fieldErrors.email} {...register('email')} />
            <Input label={t('contactPhone')} type="tel" autoComplete="tel" error={fieldErrors.phone} {...register('phone')} />
          </div>

          <fieldset className="grid gap-2">
            <legend className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-signal-500">{t('contactTopicLegend')} <span aria-hidden="true">*</span></legend>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-describedby={fieldErrors.topic ? 'contact-topic-error' : undefined} aria-invalid={Boolean(fieldErrors.topic) || undefined}>
              {topicValues.map((topic) => <label key={topic} className="cursor-pointer">
                <input type="radio" value={topic} className="peer sr-only" {...register('topic')} />
                <span className={'inline-flex min-h-11 items-center rounded-full border px-4 text-sm transition-colors peer-focus-visible:outline-none peer-focus-visible:ring-2 peer-focus-visible:ring-white ' + (selectedTopic === topic ? 'border-signal-500 bg-signal-500' : 'border-white/20')}>
                  <span className={selectedTopic === topic ? 'font-semibold text-ink-900' : 'text-white/90'}>{t(topicLabels[topic])}</span>
                </span>
              </label>)}
            </div>
            {fieldErrors.topic && <p id="contact-topic-error" className="text-xs font-medium text-red-200">{fieldErrors.topic}</p>}
          </fieldset>

          <Textarea label={t('contactMessageLabel')} required rows={2} className="!min-h-20" error={fieldErrors.message} {...register('message')} />
          <div aria-hidden="true" className="absolute -left-[10000px] top-auto h-px w-px overflow-hidden">
            <label htmlFor="contact-website">{t('contactWebsite')}</label>
            <input id="contact-website" type="text" tabIndex={-1} autoComplete="off" {...register('website')} />
          </div>
          <div className="grid gap-3 border-t border-white/15 pt-4 sm:grid-cols-[auto_1fr] sm:items-center sm:justify-between">
            <Button type="submit" variant="primary" size="lg" trailingIcon={faArrowRight} loading={createInquiry.isPending} className="justify-center text-ink-900" disabled={createInquiry.isPending}>{t('contactSend')}</Button>
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-slate-400 sm:text-right">{t('claim_contactReplyDays').replace('{hours}', site.hours)}</p>
          </div>
        </form>}
      </div>
    </section>

    <section aria-labelledby="contact-direct-title" className="bg-white px-5 py-6 sm:px-8 lg:px-10 lg:py-6 xl:px-16">
      <div className="mx-auto max-w-2xl">
        <Reveal className="mb-5 text-center">
          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-teal-700">{t('contactOtherWaysEyebrow')}</p>
          <h2 id="contact-direct-title" className="mt-3 font-display text-3xl font-semibold tracking-tight text-ink-900 sm:text-4xl">{t('contactOtherWaysTitle')}</h2>
          <div aria-hidden="true" className="mx-auto mt-4 h-0.5 w-14 bg-teal-700" />
        </Reveal>
        <Reveal className="grid auto-rows-[minmax(132px,auto)] grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
          <div aria-hidden="true" className={'grid place-items-center overflow-hidden rounded-3xl border border-mist-100 bg-ink-900 ' + tileMotionClass}>
            <span className="grid h-28 w-28 place-items-center rounded-full bg-white p-2 shadow-[0_0_36px_rgba(82,205,207,0.24)] sm:h-32 sm:w-32"><LogoMark className="h-full w-full" /></span>
          </div>
          <div className={'rounded-3xl bg-teal-900 p-5 text-white ' + tileMotionClass}>
            <TileLink href={whatsappHref} label={t('contactWhatsapp')}>
              <span aria-hidden="true" className="text-2xl text-signal-500"><FontAwesomeIcon icon={faWhatsapp} /></span>
              <span className="mt-auto font-mono text-[9px] uppercase tracking-[0.18em] text-teal-200">{t('contactTileWhatsapp')}</span>
              <span className="mt-2 font-semibold leading-5">{t('contactWhatsapp')}</span>
            </TileLink>
          </div>
          <div className={'rounded-3xl border border-mist-100 bg-white p-5 text-ink-900 ' + tileMotionClass}>
            <TileLink href={phoneHref} label={t('contactCall')}>
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-white-50 text-teal-900"><FontAwesomeIcon aria-hidden="true" icon={faPhone} /></span>
              <span className="mt-auto font-mono text-[9px] uppercase tracking-[0.16em] text-slate-500">{t('contactCall')}</span>
              <span className="mt-2 break-words font-mono text-xs">{site.phone}</span>
            </TileLink>
          </div>
          <div className={'rounded-3xl border border-mist-100 bg-white p-5 text-ink-900 ' + tileMotionClass}>
            <TileLink href={emailHref} label={t('contactWrite')}>
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-white-50 text-teal-900"><FontAwesomeIcon aria-hidden="true" icon={faEnvelope} /></span>
              <span className="mt-auto font-mono text-[9px] uppercase tracking-[0.16em] text-slate-500">{t('contactWrite')}</span>
              <span className="mt-2 break-words text-sm">{site.email}</span>
            </TileLink>
          </div>
          <Link to="/waste-guide" className={'rounded-3xl border border-mist-100 bg-white p-5 text-ink-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500 ' + tileMotionClass}>
            <LogoMark aria-hidden="true" className="h-9 w-9 text-ink-900" />
            <span className="mt-3 block font-semibold leading-5">{t('contactWasteGuideTitle')}</span>
            <span className="mt-2 inline-flex items-center gap-2 text-sm text-teal-700">{t('contactWasteGuideLink')} <FontAwesomeIcon aria-hidden="true" icon={faArrowRight} /></span>
          </Link>
          <div className={'rounded-3xl border border-mist-100 bg-white p-5 text-ink-900 ' + tileMotionClass}>
            <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-slate-500">{t('contactWorkingHours')}</span>
            <div aria-label={site.hours} className="mt-5 flex items-center gap-2">
              {days.map(([key, open]) => <span key={key} className={'h-2.5 w-2.5 rounded-full border ' + (open ? 'border-teal-700 bg-teal-700' : 'border-slate-500 bg-transparent')}><span className="sr-only">{t(key)}</span></span>)}
            </div>
            <p className="mt-4 font-display text-xl font-semibold">{site.hours}</p>
          </div>
          <div className={'rounded-3xl border border-mist-100 bg-white p-5 text-ink-900 ' + tileMotionClass}>
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-white-50 text-teal-900"><FontAwesomeIcon aria-hidden="true" icon={faLocationDot} /></span>
            <span className="mt-5 block font-mono text-[9px] uppercase tracking-[0.16em] text-slate-500">{t('contactOffice')}</span>
            <p className="mt-2 break-words text-sm leading-5">{site.address}</p>
          </div>
          <Link to="/verify" className={'flex flex-col rounded-3xl bg-signal-500 p-5 text-ink-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink-900 ' + tileMotionClass}>
            <FontAwesomeIcon aria-hidden="true" icon={faQrcode} className="text-2xl" />
            <span className="mt-auto font-semibold leading-5">{t('contactManifestPrompt')}</span>
            <span className="mt-3 inline-flex min-h-10 items-center justify-between rounded-full bg-white/50 px-4 text-xs font-semibold">{t('contactManifestGo')} <FontAwesomeIcon aria-hidden="true" icon={faArrowRight} /></span>
          </Link>
          <div className={'rounded-3xl bg-ink-900 p-5 text-white ' + tileMotionClass}>
            <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-slate-400">{t('contactFollowAlong')}</span>
            <p className="mt-6 font-display text-xl font-semibold leading-6">{t('contactFollowHeadline')}</p>
            <div className="mt-4 flex gap-2">
              {site.socialUrls.linkedin !== '#' ? <a href={site.socialUrls.linkedin} aria-label={t('footerLinkedIn')} target="_blank" rel="noopener noreferrer" className="grid h-10 w-10 place-items-center rounded-full border border-white/25 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500"><FontAwesomeIcon aria-hidden="true" icon={faLinkedinIn} /></a> : <span aria-hidden="true" className="grid h-10 w-10 place-items-center rounded-full border border-white/25 text-sm text-slate-400"><FontAwesomeIcon aria-hidden="true" icon={faLinkedinIn} /></span>}
              {site.socialUrls.facebook !== '#' ? <a href={site.socialUrls.facebook} aria-label={t('footerFacebook')} target="_blank" rel="noopener noreferrer" className="grid h-10 w-10 place-items-center rounded-full border border-white/25 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500"><FontAwesomeIcon aria-hidden="true" icon={faFacebookF} /></a> : <span aria-hidden="true" className="grid h-10 w-10 place-items-center rounded-full border border-white/25 text-sm text-slate-400"><FontAwesomeIcon aria-hidden="true" icon={faFacebookF} /></span>}
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  </div>;
}
