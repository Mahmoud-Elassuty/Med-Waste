import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '../../lib/cn';

export function Card({ className, children, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('min-w-0 rounded-2xl border border-mist-100 bg-white p-5 shadow-sm sm:p-6', className)} {...props}>{children}</div>;
}

export function CardHeading({ eyebrow, title, action, titleId, level = 3 }: { eyebrow?: string; title: ReactNode; action?: ReactNode; titleId?: string; level?: 2 | 3 }) {
  const Heading = level === 2 ? 'h2' : 'h3';
  return <div className="flex min-w-0 items-start justify-between gap-3">
    <div className="min-w-0 space-y-1">
      {eyebrow && <p className="font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-slate-500">{eyebrow}</p>}
      <Heading id={titleId} className="font-display text-xl font-semibold leading-tight text-ink-900">{title}</Heading>
    </div>
    {action && <div className="shrink-0">{action}</div>}
  </div>;
}
