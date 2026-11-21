import type { HTMLAttributes } from 'react';
import { cn } from '../../lib/cn';

/** Centered 1200px content container with 16px mobile and 24px desktop gutters. */
export function Container({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('mx-auto w-full max-w-[1200px] px-4 sm:px-6', className)} {...props} />;
}
