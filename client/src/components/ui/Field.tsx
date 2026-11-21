import { useId, type ReactNode } from 'react';

/** Shared accessible label, hint, and error wrapper for form controls. */
export function Field({ id: suppliedId, label, hint, error, required, children }: { id?: string; label: string; hint?: string; error?: string; required?: boolean; children: (id: string, describedBy?: string) => ReactNode }) {
  const autoId = useId();
  const id = suppliedId ?? autoId;
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined;
  return <div className="grid gap-1.5">
    <label htmlFor={id} className="text-sm font-semibold text-ink-900">{label}{required ? <span className="ml-1 text-waste-infectious" aria-hidden="true">*</span> : null}</label>
    {children(id, describedBy)}
    {hint && <p id={hintId} className="text-xs text-slate-500">{hint}</p>}
    {error && <p id={errorId} className="text-xs font-medium text-waste-infectious">{error}</p>}
  </div>;
}
