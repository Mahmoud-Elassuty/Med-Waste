import { cn } from '../../lib/cn';

/** Reduced-motion-aware placeholder for text, rectangular, or circular content. */
export function Skeleton({ shape = 'rect', className = '' }: { shape?: 'text' | 'rect' | 'circle'; className?: string }) {
  return <span aria-hidden="true" className={cn('block animate-pulse bg-mist-100 motion-reduce:animate-none', shape === 'text' && 'h-4 rounded', shape === 'rect' && 'rounded-xl', shape === 'circle' && 'rounded-full', className)} />;
}
