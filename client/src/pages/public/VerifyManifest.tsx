import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faArrowLeft, faArrowRight, faCircleCheck, faRotateRight } from '@fortawesome/free-solid-svg-icons';
import { ApiError, verifyManifest } from '../../lib/api';
import { wasteTypes } from '../../content/wasteTypes';
import type { PublicManifest } from '@medwaste/shared';
import { getActiveLocale, t } from '../../lib/i18n';
import { localizeWaste } from '../../lib/i18n/localizeContent';
import { formatKg } from '../../lib/customer/format';
import { queryKeys } from '../../lib/queryKeys';
import { Breadcrumbs } from '../../components/ui/Breadcrumbs';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Container } from '../../components/ui/Container';
import { Input } from '../../components/ui/Input';
import { NoIndexSeo } from './HomeSeo';
import { Presence, Reveal } from '../../lib/motion/primitives';

export function normalizeManifestCode(code: string): string {
  return code.trim().replace(/\s+/g, '').toUpperCase();
}

function formatIssuedDate(value: string): string {
  const date = new Date(value);
  return new Intl.DateTimeFormat(getActiveLocale() === 'ar' ? 'ar-EG' : 'en-EG', { dateStyle: 'medium' }).format(date);
}

function wasteStreamLabel(value: string): string {
  const waste = wasteTypes.find(({ key }) => key === value);
  return waste ? localizeWaste(waste, getActiveLocale()).name : value;
}

function ManifestResult({ manifest }: { manifest: PublicManifest }) {
  return <Card className="mt-8 overflow-hidden">
    <div className="border-b border-mist-100 bg-white-50 p-5 sm:p-7">
      <div className="flex items-start gap-4">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-teal-700 text-white"><FontAwesomeIcon aria-hidden="true" icon={faCircleCheck} /></span>
        <div className="min-w-0">
          <h2 className="font-display text-xl font-semibold text-ink-900">{t('verifyFound')}</h2>
          <p className="mt-1 text-sm text-slate-500">{t('verifyIssuedBy')}</p>
        </div>
      </div>
      <dl className="mt-6 grid gap-4 sm:grid-cols-3">
        <div><dt className="font-mono text-[9px] uppercase tracking-widest text-slate-500">{t('verifyManifestNumber')}</dt><dd className="mt-1 break-all font-mono text-sm font-semibold text-ink-900">{manifest.manifestNumber}</dd></div>
        <div><dt className="font-mono text-[9px] uppercase tracking-widest text-slate-500">{t('verifyIssuedDate')}</dt><dd className="mt-1 text-sm font-semibold text-ink-900">{formatIssuedDate(manifest.issuedAt)}</dd></div>
        <div><dt className="font-mono text-[9px] uppercase tracking-widest text-slate-500">{t('verifyFacility')}</dt><dd className="mt-1 break-words text-sm font-semibold text-ink-900">{manifest.facilityName}</dd></div>
      </dl>
    </div>
    <div className="p-5 sm:p-7">
      <div className="grid gap-3">
        <div className="hidden grid-cols-[1fr_auto] border-b border-mist-100 pb-2 font-mono text-[9px] uppercase tracking-widest text-slate-500 sm:grid">
          <span>{t('verifyWasteStream')}</span><span>{t('verifyRecordedKg')}</span>
        </div>
        {manifest.items.map((item) => <div key={item.wasteType} className="grid grid-cols-[1fr_auto] items-center gap-4 border-b border-mist-100 py-3 text-sm last:border-0">
          <span>{wasteStreamLabel(item.wasteType)}</span>
          <span className="font-mono tabular-nums">{formatKg(item.recordedKg)}</span>
        </div>)}
        <div className="flex items-baseline justify-between gap-4 border-t border-mist-100 pt-4">
          <span className="font-semibold text-ink-900">{t('verifyTotal')}</span>
          <span className="font-mono text-lg font-bold tabular-nums text-ink-900">{formatKg(manifest.totalKg)}</span>
        </div>
      </div>
    </div>
  </Card>;
}

export function VerifyManifestPage() {
  const params = useParams();
  const navigate = useNavigate();
  const routeCode = params.code ?? '';
  const normalizedCode = useMemo(() => normalizeManifestCode(routeCode), [routeCode]);
  const [code, setCode] = useState(routeCode);
  const [inputError, setInputError] = useState(false);
  const validCode = normalizedCode.length >= 16 && normalizedCode.length <= 120;
  const query = useQuery({
    queryKey: queryKeys.public.manifest(normalizedCode),
    queryFn: () => verifyManifest(normalizedCode),
    enabled: Boolean(routeCode) && validCode,
    retry: false,
  });

  useEffect(() => {
    setCode(routeCode);
    setInputError(Boolean(routeCode) && !validCode);
  }, [routeCode, validCode]);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const normalized = normalizeManifestCode(code);
    if (normalized.length < 16 || normalized.length > 120) {
      setInputError(true);
      return;
    }
    setInputError(false);
    navigate('/verify/' + encodeURIComponent(normalized));
  };
  const notFound = query.error instanceof ApiError && query.error.code === 'NOT_FOUND';
  const rateLimited = query.error instanceof ApiError && (query.error.code === 'RATE_LIMITED' || query.error.status === 429);

  return <div className="min-h-[60vh] bg-white-50 py-10 sm:py-14 lg:py-16">
    <NoIndexSeo />
    <Container>
      <Breadcrumbs label={t('verifyBreadcrumbLabel')} items={[
        { label: t('verifyBreadcrumbHome'), to: '/' },
        { label: t('verifyBreadcrumbCurrent') },
      ]} />
      <div className="mx-auto mt-10 max-w-3xl lg:mt-14">
        <Reveal mount><p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-teal-700">{t('verifyEyebrow')}</p>
        <h1 className="mt-3 font-display text-4xl font-semibold tracking-[-0.045em] text-ink-900 sm:text-5xl">{t('verifyHeading')}</h1>
        <p className="mt-4 max-w-2xl text-sm leading-6 text-slate-500 sm:text-base">{t('verifyIntro')}</p></Reveal>
        <form className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-end" onSubmit={submit} noValidate>
          <div className="min-w-0 flex-1">
            <Input label={t('verifyCodeLabel')} value={code} onChange={(event) => { setCode(event.target.value); setInputError(false); }} placeholder={t('verifyCodePlaceholder')} autoComplete="off" spellCheck={false} error={inputError ? t('verifyInvalid') : undefined} />
          </div>
          <Button type="submit" variant="primary" size="md" trailingIcon={faArrowRight} className="justify-center text-ink-900">{t('verifySubmit')}</Button>
        </form>

        {query.isLoading && <div role="status" className="mt-8 rounded-3xl border border-mist-100 bg-white p-6 text-sm text-slate-500">{t('verifyLoading')}</div>}
        {query.isSuccess && <Presence identity={query.data.manifestNumber}><ManifestResult manifest={query.data} /></Presence>}
        {query.isError && (notFound || rateLimited) && <div role="status" className="mt-8 rounded-3xl border border-mist-100 bg-white p-6">
          <h2 className="font-display text-2xl font-semibold text-ink-900">{notFound ? t('verifyNotFoundTitle') : t('verifyRateLimited')}</h2>
          {notFound && <p className="mt-2 text-sm leading-6 text-slate-500">{t('verifyNotFoundDescription')}</p>}
        </div>}
        {query.isError && !notFound && !rateLimited && <div role="alert" className="mt-8 rounded-3xl border border-mist-100 bg-white p-6">
          <h2 className="font-display text-2xl font-semibold text-ink-900">{t('verifyErrorTitle')}</h2>
          <p className="mt-2 text-sm leading-6 text-slate-500">{t('verifyErrorDescription')}</p>
          <Button type="button" variant="outline" size="sm" leadingIcon={faRotateRight} onClick={() => { void query.refetch(); }} className="mt-5">{t('verifyRetry')}</Button>
        </div>}
        {query.data && <Button type="button" variant="outline" size="sm" leadingIcon={faArrowLeft} onClick={() => { setCode(''); setInputError(false); navigate('/verify'); }} className="mt-5">{t('verifyReset')}</Button>}
      </div>
    </Container>
  </div>;
}
