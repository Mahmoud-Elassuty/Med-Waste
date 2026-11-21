import { forwardRef, type TextareaHTMLAttributes } from 'react';
import { cn } from '../../lib/cn';
import { Field } from './Field';

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> { label: string; hint?: string; error?: string; }

/** Labeled textarea with accessible field messaging and forwarded ref. */
export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea({ label, hint, error, required, className, id, ...props }, ref) {
  return <Field id={id} label={label} hint={hint} error={error} required={required}>{(fieldId, describedBy) => <textarea ref={ref} id={fieldId} aria-describedby={describedBy} aria-invalid={Boolean(error) || undefined} required={required} className={cn('min-h-28 w-full rounded-xl border border-mist-100 bg-white px-3.5 py-3 text-sm text-ink-900 placeholder:text-slate-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500 disabled:cursor-not-allowed disabled:bg-mist-100', className)} {...props} />}</Field>;
});
