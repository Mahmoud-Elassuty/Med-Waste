import type { FormEvent } from 'react';
import { Button } from '../ui/Button';
import { Card, CardHeading } from './Card';
import { DashboardSkeleton } from './DashboardSkeleton';
import { formatCustomerTimestamp } from '../../lib/customer/format';

export interface InternalNoteRecord {
  id: string;
  text: string;
  authorName: string;
  createdAt: string;
}

export interface InternalNotesLabels {
  title: string;
  loading: string;
  loadError: string;
  tryAgain: string;
  empty: string;
  addLabel: string;
  placeholder: string;
  save: string;
  saving: string;
  required: string;
  saveError: string;
  savedLength: (current: number) => string;
}

/** Shared private admin notes card. Keep its API separate from customer-facing records. */
export function InternalNotes({
  notes, labels, loading = false, error = false, pending = false,
  value, noteError, onValueChange, onSubmit, onRetry,
}: {
  notes: readonly InternalNoteRecord[];
  labels: InternalNotesLabels;
  loading?: boolean;
  error?: boolean;
  pending?: boolean;
  value: string;
  noteError?: string;
  onValueChange: (value: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onRetry: () => void;
}) {
  return <Card className="grid min-w-0 gap-4">
    <CardHeading level={2} title={labels.title} />
    {loading ? <DashboardSkeleton variant="table" label={labels.loading} />
      : error ? <div role="alert" className="grid gap-3 rounded-xl border border-status-missed/30 bg-status-missed/10 p-3 text-sm text-ink-900"><p>{labels.loadError}</p><Button type="button" variant="outline" onClick={onRetry}>{labels.tryAgain}</Button></div>
        : notes.length ? <ol className="grid gap-3">{notes.map((note) => <li key={note.id} className="grid gap-1 border-b border-mist-100 pb-3 last:border-0 last:pb-0"><p className="whitespace-pre-wrap break-words text-sm leading-6 text-ink-900">{note.text}</p><p className="font-mono text-[10px] text-slate-500">{note.authorName} · {formatCustomerTimestamp(note.createdAt)}</p></li>)}</ol>
          : <p className="text-sm text-slate-500">{labels.empty}</p>}
    <form onSubmit={onSubmit} className="grid gap-2 border-t border-mist-100 pt-4">
      <label htmlFor="admin-internal-note" className="text-sm font-semibold text-ink-900">{labels.addLabel}</label>
      <textarea id="admin-internal-note" value={value} onChange={(event) => onValueChange(event.target.value)} maxLength={1000} rows={4} placeholder={labels.placeholder} aria-invalid={Boolean(noteError) || undefined} aria-describedby={noteError ? 'admin-internal-note-error' : undefined} className="w-full rounded-xl border border-mist-100 px-3 py-2 text-sm text-ink-900 placeholder:text-slate-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500" />
      <p className="text-right font-mono text-[10px] text-slate-500">{labels.savedLength(value.length)}</p>
      {noteError && <p id="admin-internal-note-error" role="alert" className="text-sm text-status-missed">{noteError}</p>}
      <Button type="submit" disabled={!value.trim() || pending} loading={pending}>{pending ? labels.saving : labels.save}</Button>
    </form>
  </Card>;
}
