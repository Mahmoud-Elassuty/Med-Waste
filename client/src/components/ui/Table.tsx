import type { ReactNode } from 'react';
import { t } from '../../lib/i18n';
import { Skeleton } from './Skeleton';

export interface TableColumn<Row> { key: string; label: string; render?: (row: Row) => ReactNode; }
export interface TableProps<Row> { columns: TableColumn<Row>[]; rows: Row[]; rowKey: (row: Row, index: number) => string | number; stickyHeader?: boolean; loading?: boolean; loadingRows?: number; emptyState?: ReactNode; }

/** Semantic responsive table with sticky headers and equivalent mobile card rows. */
export function Table<Row>({ columns, rows, rowKey, stickyHeader = false, loading = false, loadingRows = 3, emptyState }: TableProps<Row>) {
  const cell = (row: Row, column: TableColumn<Row>) => column.render ? column.render(row) : String((row as Record<string, unknown>)[column.key] ?? '');
  return <div className="w-full">
    <div className="hidden overflow-x-auto rounded-2xl border border-mist-100 md:block">
      <table className="w-full border-collapse text-left text-sm"><thead className={stickyHeader ? 'sticky top-0 z-10 bg-white' : 'bg-white-50'}><tr>{columns.map((column) => <th key={column.key} scope="col" className="px-4 py-3 font-mono text-[11px] uppercase tracking-wider text-slate-500">{column.label}</th>)}</tr></thead>
        <tbody className="divide-y divide-mist-100">{loading ? Array.from({ length: loadingRows }, (_, i) => <tr key={i}><td colSpan={columns.length} className="p-4"><Skeleton className="h-5 w-full" /></td></tr>) : rows.length ? rows.map((row, index) => <tr key={rowKey(row, index)} className="bg-white">{columns.map((column) => <td key={column.key} className="px-4 py-3 text-ink-900">{cell(row, column)}</td>)}</tr>) : <tr><td colSpan={columns.length} className="px-4 py-10 text-center text-slate-500">{emptyState ?? t('tableEmpty')}</td></tr>}</tbody>
      </table>
    </div>
    <div className="grid gap-3 md:hidden">{loading ? Array.from({ length: loadingRows }, (_, i) => <div key={i} className="rounded-2xl border border-mist-100 bg-white p-4"><Skeleton className="h-20 w-full" /></div>) : rows.length ? rows.map((row, index) => <article key={rowKey(row, index)} className="grid gap-3 rounded-2xl border border-mist-100 bg-white p-4">{columns.map((column) => <div key={column.key} data-label={column.label} className="grid grid-cols-[minmax(5rem,35%)_1fr] gap-3 text-sm"><span className="font-mono text-[10px] uppercase tracking-wide text-slate-500">{column.label}</span><span className="min-w-0 break-words text-ink-900">{cell(row, column)}</span></div>)}</article>) : <div className="rounded-2xl border border-mist-100 bg-white px-4 py-10 text-center text-slate-500">{emptyState ?? t('tableEmpty')}</div>}</div>
  </div>;
}
