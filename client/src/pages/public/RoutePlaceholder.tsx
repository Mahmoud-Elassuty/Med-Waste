import { useMatches, useParams } from 'react-router-dom';
import { wasteTypes } from '../../content/wasteTypes';
import { t, type TranslationKey } from '../../lib/i18n';

export function RoutePlaceholder() {
  const match = useMatches().at(-1);
  const titleKey = (match?.handle as { titleKey?: TranslationKey } | undefined)?.titleKey;
  return <Placeholder title={t(titleKey ?? 'notFoundTitle')} />;
}

export function WasteTypePlaceholder() {
  const { key } = useParams();
  const wasteType = wasteTypes.find((item) => item.key === key);
  return <Placeholder title={wasteType?.name ?? t('navWasteGuide')} />;
}

export function NotFoundPage() {
  return <Placeholder title={t('notFoundTitle')} />;
}

function Placeholder({ title }: { title: string }) {
  return <div className="mx-auto grid min-h-[55vh] max-w-5xl content-center gap-3 px-5 py-12">
    <h1 className="font-display text-4xl text-ink-900">{title}</h1>
    <p className="text-slate-500">{t('comingLater')}</p>
  </div>;
}
