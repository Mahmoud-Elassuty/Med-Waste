import { forwardRef, type InputHTMLAttributes } from 'react';
import { cn } from '../../lib/cn';
import { Field } from './Field';

export interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'size'> { label: string; hint?: string; error?: string; }

/** Labeled native input with hint/error descriptions and React Hook Form ref support. */
export const Input = forwardRef<HTMLInputElement, InputProps>(function Input({ label, hint, error, required, className, id, ...props }, ref) {
  return <Field id={id} label={label} hint={hint} error={error} required={required}>{(fieldId, describedBy) => <input ref={ref} id={fieldId} aria-describedby={describedBy} aria-invalid={Boolean(error) || undefined} required={required} className={cn('min-h-11 w-full rounded-xl border border-mist-100 bg-white px-3.5 text-sm text-ink-900 placeholder:text-slate-500 focus-visible:border-teal-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500 disabled:cursor-not-allowed disabled:bg-mist-100', className)} {...props} />}</Field>;
});
