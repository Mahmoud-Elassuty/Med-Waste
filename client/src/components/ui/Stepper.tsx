import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faCheck, faCircleExclamation } from '@fortawesome/free-solid-svg-icons';
import { cn } from '../../lib/cn';
import { t } from '../../lib/i18n';

export type StepState = 'done' | 'current' | 'upcoming' | 'failed';
export interface StepItem { label: string; state: StepState; description?: string; }

/** Horizontal or vertical progress list with explicit state labels and shapes. */
export function Stepper({ steps, orientation = 'horizontal', className }: { steps: StepItem[]; orientation?: 'horizontal' | 'vertical'; className?: string }) {
  return <ol className={cn('flex', orientation === 'horizontal' ? 'flex-col gap-4 sm:flex-row sm:items-start' : 'flex-col gap-2', className)} aria-label={t('progress')}>
    {steps.map((step, index) => <li key={`${step.label}-${index}`} aria-current={step.state === 'current' ? 'step' : undefined} className={cn('flex gap-3', orientation === 'horizontal' ? 'sm:flex-1' : '')}>
      <span className={cn('grid h-8 w-8 shrink-0 place-items-center rounded-full border text-xs font-bold', step.state === 'done' && 'border-teal-700 bg-teal-700 text-white', step.state === 'current' && 'border-ink-900 bg-ink-900 text-white', step.state === 'upcoming' && 'border-slate-500 text-slate-500', step.state === 'failed' && 'border-waste-infectious bg-waste-infectious text-white')}>
        {step.state === 'done' ? <FontAwesomeIcon icon={faCheck} aria-label={t('statusCompleteIcon')} /> : step.state === 'failed' ? <FontAwesomeIcon icon={faCircleExclamation} aria-label={t('statusFailedIcon')} /> : index + 1}
      </span>
      <span className="grid gap-1"><span className="text-sm font-semibold text-ink-900">{step.label}</span>{step.description && <span className="text-xs text-slate-500">{step.description}</span>}</span>
    </li>)}
  </ol>;
}
