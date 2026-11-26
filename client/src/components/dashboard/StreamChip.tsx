import type { WasteType } from '@medwaste/shared';
import type { TranslationKey } from '../../lib/i18n';
import { t } from '../../lib/i18n';

const streamMeta: Record<WasteType, { dot: string; label: TranslationKey }> = {
  infectious: { dot: 'bg-waste-infectious', label: 'wasteInfectious' },
  sharps: { dot: 'bg-waste-sharps', label: 'wasteSharps' },
  pathological: { dot: 'bg-waste-pathological', label: 'wastePathological' },
  pharmaceutical: { dot: 'bg-waste-pharmaceutical', label: 'wastePharmaceutical' },
  chemical: { dot: 'bg-waste-chemical', label: 'wasteChemical' },
  general: { dot: 'bg-waste-general', label: 'wasteGeneral' },
};

export const streamChipClassName = 'inline-flex min-h-7 items-center gap-2 rounded-full border border-mist-100 bg-white-50 px-2.5 py-1 text-xs font-medium text-ink-900';

export function StreamChip({ stream }: { stream: WasteType }) {
  const meta = streamMeta[stream];
  return <span className={streamChipClassName}>
    <span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${meta.dot}`} />{t(meta.label)}
  </span>;
}
