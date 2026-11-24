import type { ReactNode } from 'react';
import { faCircleInfo, faTriangleExclamation } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { cn } from '../../lib/cn';

export function Banner({ variant, title, description, children, className, level = 3 }: { variant: 'info' | 'warning'; title: string; description?: string; children?: ReactNode; className?: string; level?: 2 | 3 }) {
  const Heading = level === 2 ? 'h2' : 'h3';
  const warning = variant === 'warning';
  return <section role={warning ? 'alert' : 'status'} className={cn('flex flex-col gap-4 rounded-2xl border p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6', warning ? 'border-signal-500/40 bg-signal-500/15' : 'border-teal-500/20 bg-mist-100/70', className)}>
    <div className="flex min-w-0 gap-3">
      <FontAwesomeIcon icon={warning ? faTriangleExclamation : faCircleInfo} aria-hidden="true" className={cn('mt-1 shrink-0', warning ? 'text-ink-900' : 'text-teal-700')} />
      <div className="min-w-0 space-y-1">
        <Heading className="font-display text-lg font-semibold text-ink-900">{title}</Heading>
        {description && <p className="max-w-3xl text-sm leading-6 text-slate-500">{description}</p>}
      </div>
    </div>
    {children && <div className="shrink-0">{children}</div>}
  </section>;
}
