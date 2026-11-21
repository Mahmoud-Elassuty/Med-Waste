import { forwardRef, useId, type InputHTMLAttributes } from 'react';
import { cn } from '../../lib/cn';

export interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> { label: string; hint?: string; error?: string; }

/** Labeled native checkbox with accessible field messaging and forwarded ref. */
export const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(function Checkbox({ label, hint, error, required, className, id, ...props }, ref) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  const hintId = hint ? `${fieldId}-hint` : undefined;
  const errorId = error ? `${fieldId}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined;
  return <div className="grid gap-1.5">
    <label htmlFor={fieldId} className="flex items-center gap-2 text-sm font-semibold text-ink-900"><input ref={ref} type="checkbox" id={fieldId} aria-describedby={describedBy} aria-invalid={Boolean(error) || undefined} required={required} className={cn('h-5 w-5 rounded border-mist-100 accent-teal-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500', className)} {...props} />{label}{required && <span aria-hidden="true" className="text-waste-infectious">*</span>}</label>
    {hint && <p id={hintId} className="pl-7 text-xs text-slate-500">{hint}</p>}{error && <p id={errorId} className="pl-7 text-xs font-medium text-waste-infectious">{error}</p>}
  </div>;
});
