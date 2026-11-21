import type { HTMLAttributes } from 'react';
import { cn } from '../../lib/cn';

/** Uppercase mono label used for section numbers, eyebrows, and IDs. */
export function Eyebrow({ className, ...props }: HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cn('font-mono text-[10px] font-medium uppercase tracking-[0.22em] text-teal-700', className)} {...props} />;
}
