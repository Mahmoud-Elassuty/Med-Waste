import { cn } from '../../lib/cn';

export interface FilterPillOption<Value extends string = string> { value: Value; label: string; }

export function FilterPills<Value extends string>({ label, options, value, onChange, className }: {
  label: string;
  options: readonly FilterPillOption<Value>[];
  value: Value;
  onChange: (value: Value) => void;
  className?: string;
}) {
  return <div role="group" aria-label={label} className={cn('flex flex-wrap gap-2', className)}>
    {options.map((option) => {
      const selected = option.value === value;
      return <button key={option.value} type="button" aria-pressed={selected} onClick={() => onChange(option.value)} className={cn('min-h-11 rounded-full border px-4 text-xs font-semibold transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500', selected ? 'border-teal-700 bg-teal-700 text-white' : 'border-mist-100 bg-white text-ink-900 hover:bg-white-50')}>
        {option.label}
      </button>;
    })}
  </div>;
}
