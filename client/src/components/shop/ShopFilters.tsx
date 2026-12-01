import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faMagnifyingGlass } from '@fortawesome/free-solid-svg-icons';
import type { WasteType } from '@medwaste/shared';
import { t } from '../../lib/i18n';
import type { ShopCategory, ShopFilters as ShopFilterState } from '../../lib/shop/logic';

const categories: Array<{ id: ShopCategory; label: Parameters<typeof t>[0] }> = [
  { id: 'all', label: 'shopCategoryAll' },
  { id: 'containers', label: 'shopCategoryContainers' },
  { id: 'bags', label: 'shopCategoryBags' },
  { id: 'labels', label: 'shopCategoryLabels' },
  { id: 'safety', label: 'shopCategorySafetyCleaning' },
];

const streams: Array<{ id: WasteType; label: Parameters<typeof t>[0]; dot: string }> = [
  { id: 'infectious', label: 'wasteInfectious', dot: 'bg-waste-infectious' },
  { id: 'sharps', label: 'wasteSharps', dot: 'bg-waste-sharps' },
  { id: 'pathological', label: 'wastePathological', dot: 'bg-waste-pathological' },
  { id: 'pharmaceutical', label: 'wastePharmaceutical', dot: 'bg-waste-pharmaceutical' },
  { id: 'chemical', label: 'wasteChemical', dot: 'bg-waste-chemical' },
  { id: 'general', label: 'wasteGeneral', dot: 'bg-waste-general' },
];

export function ShopFilters({ filters, categoryCounts, onCategoryChange, onStreamChange, onQueryChange }: {
  filters: ShopFilterState;
  categoryCounts: Record<ShopCategory, number>;
  onCategoryChange: (category: ShopCategory) => void;
  onStreamChange: (stream: WasteType | null) => void;
  onQueryChange: (query: string) => void;
}) {
  return <section aria-label={t('shopCategoryFilterLabel')} className="border-b border-mist-100 bg-white">
    <div className="mx-auto grid max-w-[1200px] gap-2 px-4 py-2 sm:px-6">
      <div className="grid min-w-0 gap-1 sm:flex sm:items-center sm:gap-3">
        <div role="group" aria-label={t('shopCategoryFilterLabel')} className="order-2 flex min-w-0 max-w-full items-center gap-1.5 overflow-x-auto py-1 sm:order-1 sm:flex-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {categories.map(({ id, label }) => <button
            key={id}
            type="button"
            onClick={() => onCategoryChange(id)}
            aria-pressed={filters.category === id}
            className={`min-h-8 shrink-0 rounded-full border px-2.5 text-[9px] font-medium uppercase tracking-[0.06em] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500 focus-visible:ring-offset-2 motion-reduce:transition-none sm:px-3 sm:text-[10px] ${filters.category === id ? 'border-ink-900 bg-ink-900 text-white' : 'border-mist-100 bg-white-50 text-slate-500 hover:border-teal-700 hover:text-ink-900'}`}
          >{t(label)} <span className="ml-1 tabular-nums">({categoryCounts[id]})</span></button>)}
        </div>
        <div className="relative order-1 w-full min-w-0 sm:order-2 sm:w-[220px] sm:shrink-0 lg:w-64">
          <label className="sr-only" htmlFor="shop-search">{t('shopSearchLabel')}</label>
          <FontAwesomeIcon icon={faMagnifyingGlass} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-500" />
          <input
            id="shop-search"
            type="search"
            value={filters.q}
            onChange={(event) => onQueryChange(event.target.value)}
            placeholder={t('shopSearchPlaceholder')}
            className="min-h-9 w-full rounded-lg border border-mist-100 bg-white-50 pl-9 pr-2 text-xs text-ink-900 placeholder:text-slate-500 focus-visible:border-teal-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500 sm:text-sm"
          />
        </div>
      </div>

      <div className="-mx-4 overflow-x-auto px-4 sm:-mx-6 sm:px-6 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="group" aria-label={t('shopStreamFilterLabel')}>
          <div className="flex w-max min-w-full gap-1.5 py-0.5">
            <button
              type="button"
              onClick={() => onStreamChange(null)}
              aria-pressed={filters.stream === null}
              className={`min-h-7 shrink-0 rounded-full border px-3 text-[10px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500 motion-reduce:transition-none ${filters.stream === null ? 'border-teal-700 bg-teal-700 text-white' : 'border-mist-100 bg-white text-slate-500 hover:text-ink-900'}`}
            >{t('shopAllStreams')}</button>
            {streams.map(({ id, label, dot }) => <button
              key={id}
              type="button"
              onClick={() => onStreamChange(filters.stream === id ? null : id)}
              aria-pressed={filters.stream === id}
              className={`inline-flex min-h-7 shrink-0 items-center gap-1.5 rounded-full border px-3 text-[10px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500 motion-reduce:transition-none ${filters.stream === id ? 'border-ink-900 bg-ink-900 text-white' : 'border-mist-100 bg-white text-slate-500 hover:text-ink-900'}`}
            ><span aria-hidden="true" className={`h-2 w-2 rounded-full ${dot}`} />{t(label)}</button>)}
          </div>
      </div>
    </div>
  </section>;
}
