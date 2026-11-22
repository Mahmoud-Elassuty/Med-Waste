import { Link } from 'react-router-dom';

export interface BreadcrumbItem {
  label: string;
  to?: string;
}

/** Left-aligned, accessible breadcrumb trail for public page headers. */
export function Breadcrumbs({ items, label }: { items: BreadcrumbItem[]; label: string }) {
  return <nav aria-label={label} className="w-full">
    <ol className="flex flex-wrap items-center justify-start gap-3 font-mono text-[10px] uppercase tracking-widest text-slate-500">
      {items.map((item, index) => {
        const current = index === items.length - 1;
        return <li key={`${item.label}-${index}`} className="flex items-center gap-3">
          {index > 0 && <span aria-hidden="true" className="text-mist-100">/</span>}
          {item.to && !current
            ? <Link to={item.to} className="rounded hover:text-teal-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink-900">{item.label}</Link>
            : <span aria-current={current ? 'page' : undefined} className={current ? 'font-semibold text-ink-900' : undefined}>{item.label}</span>}
        </li>;
      })}
    </ol>
  </nav>;
}
