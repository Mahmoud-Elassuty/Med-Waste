import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faArrowRight } from '@fortawesome/free-solid-svg-icons';
import { WASTE_TYPES, type WasteType, type WasteTypeDTO } from '@medwaste/shared';
import { Link } from 'react-router-dom';
import { EmptyState } from '../../components/ui/EmptyState';
import { Eyebrow } from '../../components/ui/Eyebrow';
import { Skeleton } from '../../components/ui/Skeleton';
import { t, type TranslationKey } from '../../lib/i18n';
import { useWasteTypes } from '../../hooks';

const WASTE_STREAMS: Record<WasteType, { image: string; altKey: TranslationKey; nameKey: TranslationKey; captionKey: TranslationKey; tint: string; dot: string; border: string }> = {
  infectious: {
    image: '/waste-guide/infectious.jpg',
    altKey: 'wasteGuideInfectiousImageAlt',
    nameKey: 'wasteGuideInfectious',
    captionKey: 'wasteGuideInfectiousCaption',
    tint: 'bg-waste-infectious/60',
    dot: 'bg-waste-infectious',
    border: 'border-waste-infectious',
  },
  sharps: {
    image: '/waste-guide/sharps.jpg',
    altKey: 'wasteGuideSharpsImageAlt',
    nameKey: 'wasteGuideSharps',
    captionKey: 'wasteGuideSharpsCaption',
    tint: 'bg-waste-sharps/60',
    dot: 'bg-waste-sharps',
    border: 'border-waste-sharps',
  },
  pathological: {
    image: '/waste-guide/pathological.jpg',
    altKey: 'wasteGuidePathologicalImageAlt',
    nameKey: 'wasteGuidePathological',
    captionKey: 'wasteGuidePathologicalCaption',
    tint: 'bg-waste-pathological/60',
    dot: 'bg-waste-pathological',
    border: 'border-waste-pathological',
  },
  pharmaceutical: {
    image: '/waste-guide/pharmaceutical.jpg',
    altKey: 'wasteGuidePharmaceuticalImageAlt',
    nameKey: 'wasteGuidePharmaceutical',
    captionKey: 'wasteGuidePharmaceuticalCaption',
    tint: 'bg-waste-pharmaceutical/60',
    dot: 'bg-waste-pharmaceutical',
    border: 'border-waste-pharmaceutical',
  },
  chemical: {
    image: '/waste-guide/chemical.jpg',
    altKey: 'wasteGuideChemicalImageAlt',
    nameKey: 'wasteGuideChemical',
    captionKey: 'wasteGuideChemicalCaption',
    tint: 'bg-waste-chemical/60',
    dot: 'bg-waste-chemical',
    border: 'border-waste-chemical',
  },
  general: {
    image: '/waste-guide/general.jpg',
    altKey: 'wasteGuideGeneralImageAlt',
    nameKey: 'wasteGuideGeneral',
    captionKey: 'wasteGuideGeneralCaption',
    tint: 'bg-waste-general/60',
    dot: 'bg-waste-general',
    border: 'border-waste-general',
  },
};

export function WasteGuidePage() {
  const { data, isLoading, isError, refetch } = useWasteTypes();
  const wasteTypes = orderWasteTypes(data ?? []);

  return <div className="bg-white text-ink-900">
    <section aria-labelledby="waste-guide-page-title" className="mx-auto flex min-h-[320px] w-full max-w-[1152px] items-center px-4 py-12 sm:min-h-[357px] sm:px-6 sm:py-16 lg:py-20">
      <div className="grid w-full items-center gap-7 lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-16">
        <div>
          <Eyebrow>{t('homeWasteGuideClassification')}</Eyebrow>
          <h1 id="waste-guide-page-title" className="mt-5 max-w-[800px] font-display text-[clamp(2.5rem,5vw,4.5rem)] font-semibold leading-[1.02] tracking-[-0.05em] text-ink-900">
            {t('homeWasteGuideTitle')}
          </h1>
        </div>
        <p className="max-w-[300px] text-sm leading-6 text-slate-500 sm:text-base sm:leading-7 lg:mt-8">
          {t('wasteGuidePageDescription')}
        </p>
      </div>
    </section>

    {isLoading
      ? <WasteGuideLoading />
      : isError
        ? <div role="alert" className="mx-auto grid min-h-64 max-w-3xl justify-items-center content-center gap-4 px-5 py-12 text-center">
          <p className="text-sm leading-6 text-slate-500">{t('homeWasteGuideError')}</p>
          <button type="button" onClick={() => { void refetch(); }} className="rounded-full border border-mist-100 px-5 py-2.5 text-sm font-semibold text-ink-900 transition-colors hover:border-teal-700 hover:bg-white-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 motion-reduce:transition-none">
            {t('homeRetry')}
          </button>
        </div>
        : wasteTypes.length === 0
          ? <section aria-label={t('wasteGuideStreamsLabel')} className="mx-auto max-w-3xl px-5 py-12">
            <EmptyState title={t('homeWasteGuideEmptyTitle')} description={t('homeWasteGuideEmptyDescription')} />
          </section>
          : <WasteGuidePanels wasteTypes={wasteTypes} />}
  </div>;
}

function WasteGuidePanels({ wasteTypes }: { wasteTypes: WasteTypeDTO[] }) {
  return <>
    <section aria-label={t('wasteGuideStreamsLabel')} className="flex w-full flex-col overflow-hidden lg:h-[640px] lg:flex-row">
      {wasteTypes.map((wasteType, index) => <WasteGuidePanel key={wasteType.key} wasteType={wasteType} index={index} />)}
    </section>
    <div className="mx-auto flex w-full max-w-[1152px] flex-col gap-4 px-4 py-10 sm:px-6 md:flex-row md:items-center md:justify-between md:py-10">
      <p className="font-mono text-[9px] font-medium uppercase tracking-[0.16em] text-slate-500">{t('wasteGuideInteractionHint')}</p>
      <p className="font-mono text-[9px] font-medium uppercase tracking-[0.12em] text-slate-500">{t('wasteGuideInformationNote')}</p>
    </div>
  </>;
}

function WasteGuidePanel({ wasteType, index }: { wasteType: WasteTypeDTO; index: number }) {
  const stream = WASTE_STREAMS[wasteType.key];
  return <Link
    to={`/waste-guide/${wasteType.key}`}
    aria-label={`${t(stream.nameKey)}. ${t('wasteGuideExploreStream')}`}
    data-testid="waste-guide-page-panel"
    data-waste-key={wasteType.key}
    className={`group relative isolate flex min-h-[210px] flex-1 flex-col justify-between overflow-hidden border-t-4 bg-ink-900 p-6 text-white transition-[flex] duration-500 ease-out focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 lg:h-full lg:min-h-0 lg:basis-0 xl:px-3 xl:transition-[flex] xl:duration-500 xl:hover:flex-[1.35] xl:focus-visible:flex-[1.35] 2xl:p-7 2xl:hover:flex-[1.65] 2xl:focus-visible:flex-[1.65] motion-reduce:transition-none sm:p-7 ${stream.border}`}
  >
    <img
      src={stream.image}
      alt={t(stream.altKey)}
      width={382}
      height={512}
      loading={index < 2 ? 'eager' : 'lazy'}
      decoding="async"
      className="absolute inset-0 z-0 h-full w-full object-cover transition-transform duration-700 ease-out xl:group-hover:scale-105 motion-reduce:transition-none"
    />
    <div aria-hidden="true" className={`absolute inset-0 z-10 transition-opacity duration-500 lg:group-hover:opacity-25 lg:group-focus-visible:opacity-25 motion-reduce:transition-none ${stream.tint}`} />
    <div aria-hidden="true" className="absolute inset-0 z-10 bg-gradient-to-t from-ink-900/90 via-ink-900/60 to-ink-900/65" />

    <div className="relative z-20 flex items-center justify-between font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-white">
      <span>{String(index + 1).padStart(2, '0')}</span>
      <span aria-hidden="true" className={`h-2.5 w-2.5 rounded-full ring-2 ring-white/60 ${stream.dot}`} />
    </div>

    <div className="relative z-20 mt-8">
      <h2 className="font-display text-2xl font-semibold leading-tight tracking-[-0.03em] text-white sm:text-3xl">{t(stream.nameKey)}</h2>
      <p className="mt-2 line-clamp-2 max-w-sm text-xs leading-5 text-white/90 xl:whitespace-nowrap">{t(stream.captionKey)}</p>
      <span className="mt-4 inline-flex items-center gap-2 font-mono text-[10px] font-medium uppercase tracking-[0.15em] text-signal-500 transition-[opacity,transform] duration-300 lg:translate-y-2 lg:opacity-0 lg:group-hover:translate-y-0 lg:group-hover:opacity-100 lg:group-focus-visible:translate-y-0 lg:group-focus-visible:opacity-100 group-hover:translate-x-1 group-focus-visible:translate-x-1 motion-reduce:transition-none">
        {t('wasteGuideExploreStream')} <FontAwesomeIcon icon={faArrowRight} aria-hidden="true" />
      </span>
    </div>
  </Link>;
}

function WasteGuideLoading() {
  return <section className="flex flex-col gap-px overflow-hidden bg-white lg:h-[640px] lg:flex-row" role="status" aria-label={t('homeWasteGuideLoading')} aria-busy="true">
    {WASTE_TYPES.map((key) => <div key={key} className="grid min-h-[210px] flex-1 content-between bg-ink-900 p-6 sm:p-8 lg:h-full">
      <Skeleton shape="text" className="w-10 bg-white/20" />
      <div className="grid gap-3">
        <Skeleton shape="text" className="h-8 w-2/3 bg-white/20" />
        <Skeleton shape="text" className="w-full bg-white/20" />
      </div>
    </div>)}
  </section>;
}

function orderWasteTypes(items: WasteTypeDTO[]): WasteTypeDTO[] {
  const position = new Map(WASTE_TYPES.map((key, index) => [key, index]));
  return [...items].sort((a, b) => (position.get(a.key) ?? WASTE_TYPES.length) - (position.get(b.key) ?? WASTE_TYPES.length));
}
