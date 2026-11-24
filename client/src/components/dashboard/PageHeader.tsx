import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';

/** Editorial heading block for pages inside the shared dashboard shell. */
export function PageHeader({ title, subtitle, actions, className, showTitle = true }: { title: string; subtitle?: ReactNode; actions?: ReactNode; className?: string; showTitle?: boolean }) {
  return <header className={cn('flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between', className)}>
    <div className="min-w-0 space-y-1.5">
      {showTitle && <h2 className="font-display text-3xl font-semibold tracking-tight text-ink-900 sm:text-4xl">{title}</h2>}
      {subtitle && <p className="max-w-2xl text-sm leading-6 text-slate-500">{subtitle}</p>}
    </div>
    {actions && <div className="flex shrink-0 flex-wrap items-start gap-3">{actions}</div>}
  </header>;
}
