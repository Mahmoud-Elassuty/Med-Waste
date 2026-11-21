import { forwardRef, type SelectHTMLAttributes } from 'react';
import { cn } from '../../lib/cn';
import { Field } from './Field';

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> { label: string; hint?: string; error?: string; }

/** Styled native select with accessible field messaging and forwarded ref. */
export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select({ label, hint, error, required, className, id, children, ...props }, ref) {
  return <Field id={id} label={label} hint={hint} error={error} required={required}>{(fieldId, describedBy) => <select ref={ref} id={fieldId} aria-describedby={describedBy} aria-invalid={Boolean(error) || undefined} required={required} className={cn('min-h-11 w-full rounded-xl border border-mist-100 bg-white px-3.5 text-sm text-ink-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500 disabled:cursor-not-allowed disabled:bg-mist-100', className)} {...props}>{children}</select>}</Field>;
});
