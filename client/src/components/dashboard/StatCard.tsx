import type { ReactNode } from 'react';
import { Card } from './Card';

export function StatCard({ id, label, value, detail, children, level = 3 }: { id: string; label: string; value: string; detail?: ReactNode; children?: ReactNode; level?: 2 | 3 }) {
  const Heading = level === 2 ? 'h2' : 'h3';
  return <article aria-labelledby={`${id}-label`}>
    <Card className="grid content-start gap-4">
      <div className="grid gap-1">
        <Heading id={`${id}-label`} className="font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-slate-500">{label}</Heading>
        <p className="font-display text-2xl font-semibold leading-tight text-ink-900 tabular-nums">{value}</p>
        {detail && <p className="text-xs leading-5 text-slate-500">{detail}</p>}
      </div>
      {children}
    </Card>
  </article>;
}
