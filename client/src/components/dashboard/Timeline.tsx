import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faCheck, faLock } from '@fortawesome/free-solid-svg-icons';
import type { TranslationKey } from '../../lib/i18n';
import { t } from '../../lib/i18n';
import { cn } from '../../lib/cn';

export type TimelineState = 'done' | 'next' | 'locked' | 'current' | 'upcoming' | 'failed' | 'cancelled' | 'missed' | 'rescheduled';
export interface TimelineItem { id: string; label: string; description?: string; state: TimelineState; current?: boolean; stateLabel?: TranslationKey; }

const stateLabels: Record<TimelineState, TranslationKey> = {
  done: 'customerStateDone', next: 'customerStateNext', locked: 'customerStateLocked', current: 'customerStateNext',
  upcoming: 'customerStateLocked', failed: 'statusMissed', cancelled: 'statusCancelled', missed: 'statusMissed', rescheduled: 'statusRescheduled',
};

const indicatorClasses: Record<TimelineState, string> = {
  done: 'border-teal-700 bg-teal-700 text-white',
  next: 'border-ink-900 bg-ink-900 text-white',
  current: 'border-ink-900 bg-ink-900 text-white',
  locked: 'border-mist-100 bg-white text-slate-500',
  upcoming: 'border-mist-100 bg-white text-slate-500',
  failed: 'border-status-missed/40 bg-status-missed/10 text-status-missed',
  cancelled: 'border-status-cancelled/40 bg-status-cancelled/10 text-status-cancelled',
  missed: 'border-status-missed/40 bg-status-missed/10 text-status-missed',
  rescheduled: 'border-status-rescheduled/40 bg-status-rescheduled/10 text-status-rescheduled',
};

/** Ordered progress list with a current step and explicit side-state support. */
export function Timeline({ items, label, className }: { items: TimelineItem[]; label: string; className?: string }) {
  return <ol aria-label={label} className={cn('grid gap-4', className)}>
    {items.map((item, index) => {
      const current = item.current || item.state === 'next' || item.state === 'current';
      return <li key={item.id} aria-current={current ? 'step' : undefined} className="relative grid grid-cols-[2rem_minmax(0,1fr)] gap-3">
        <span aria-hidden="true" className={cn('z-10 grid h-8 w-8 place-items-center rounded-full border text-xs font-semibold', indicatorClasses[item.state])}>
          {item.state === 'done' ? <FontAwesomeIcon icon={faCheck} /> : item.state === 'locked' || item.state === 'upcoming' ? <FontAwesomeIcon icon={faLock} className="text-[10px]" /> : index + 1}
        </span>
        {index < items.length - 1 && <span aria-hidden="true" className="absolute bottom-[-1rem] left-[0.95rem] top-8 w-px bg-mist-100" />}
        <div className="min-w-0 pb-1">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <p className="text-sm font-semibold text-ink-900">{item.label}</p>
            <span className="font-mono text-[9px] font-medium uppercase tracking-widest text-slate-500">{t(item.stateLabel ?? stateLabels[item.state])}</span>
          </div>
          {item.description && <p className="mt-1 text-xs leading-5 text-slate-500">{item.description}</p>}
        </div>
      </li>;
    })}
  </ol>;
}
