import type { MouseEvent, ReactNode } from 'react';
import { cn } from '../../lib/cn';
import { t } from '../../lib/i18n';

export interface ResponsiveTableColumn<Row> {
  key: string;
  label: string;
  render: (row: Row) => ReactNode;
}

export function ResponsiveTable<Row>({ caption, columns, rows, rowKey, rowLabel, emptyState, footer, onRowClick, mobileRender, className, minimumTableWidth }: {
  caption: string;
  columns: readonly ResponsiveTableColumn<Row>[];
  rows: readonly Row[];
  rowKey: (row: Row) => string;
  rowLabel?: (row: Row) => string;
  emptyState?: ReactNode;
  footer?: ReactNode;
  onRowClick?: (row: Row) => void;
  mobileRender?: (row: Row) => ReactNode;
  className?: string;
  /** Dense admin lists may scroll inside the table region at tablet widths. Mobile still uses cards. */
  minimumTableWidth?: number;
}) {
  const handleRowClick = (row: Row) => (event: MouseEvent<HTMLElement>) => {
    if (event.target instanceof Element && event.target.closest('a, button, input, select, textarea')) return;
    onRowClick?.(row);
  };
  return <div className={cn('min-w-0', className)}>
    <div className={cn('hidden min-w-0 md:block', minimumTableWidth && 'overflow-x-auto rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-signal-500')} tabIndex={minimumTableWidth ? 0 : undefined} role={minimumTableWidth ? 'region' : undefined} aria-label={minimumTableWidth ? caption : undefined}>
      <table className="w-full table-fixed border-collapse text-left text-sm" style={minimumTableWidth ? { minWidth: minimumTableWidth } : undefined}>
        <caption className="sr-only">{caption}</caption>
        <thead className="bg-white-50">
          <tr>{columns.map((column) => <th key={column.key} scope="col" className="break-words px-3 py-3 font-mono text-[9px] font-medium uppercase tracking-wider text-slate-500 lg:px-4">{column.label}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-mist-100">
          {rows.length ? rows.map((row) => <tr key={rowKey(row)} onClick={onRowClick ? handleRowClick(row) : undefined} className={cn('align-top', onRowClick && 'cursor-pointer hover:bg-white-50')}>
            {columns.map((column) => <td key={column.key} className="break-words px-3 py-3 text-ink-900 lg:px-4">{column.render(row)}</td>)}
          </tr>) : <tr><td colSpan={columns.length} className="px-4 py-8 text-center text-sm text-slate-500">{emptyState ?? t('tableEmpty')}</td></tr>}
        </tbody>
      </table>
    </div>
    <div className="grid gap-3 md:hidden">
      {rows.length ? rows.map((row) => <article key={rowKey(row)} aria-label={rowLabel?.(row)} onClick={onRowClick ? handleRowClick(row) : undefined} className={cn('min-w-0 rounded-2xl border border-mist-100 bg-white p-4 shadow-sm', onRowClick && 'cursor-pointer')}>
        {mobileRender ? mobileRender(row) : <dl className="grid gap-3">
          {columns.map((column) => <div key={column.key} className="grid min-w-0 grid-cols-[minmax(5.5rem,35%)_minmax(0,1fr)] gap-3">
            <dt className="font-mono text-[9px] font-medium uppercase tracking-wider text-slate-500">{column.label}</dt>
            <dd className="min-w-0 break-words text-sm text-ink-900">{column.render(row)}</dd>
          </div>)}
        </dl>}
      </article>) : <div role="status" className="rounded-2xl border border-mist-100 bg-white px-4 py-8 text-center text-sm text-slate-500">{emptyState ?? t('tableEmpty')}</div>}
    </div>
    {footer && rows.length > 0 && <div className="min-w-0">{footer}</div>}
  </div>;
}
