import { forwardRef, type HTMLAttributes } from 'react';
import { cn } from '../../lib/cn';

/** Rounded white content surface with an optional interactive hover state. */
export const Card = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement> & { interactive?: boolean }>(function Card({ className, interactive = false, ...props }, ref) {
  return <div ref={ref} className={cn('rounded-3xl border border-mist-100 bg-white shadow-sm', interactive && 'transition-shadow hover:shadow-md motion-reduce:transition-none', className)} {...props} />;
});

/** Header region for a Card. */
export function CardHeader({ className, ...props }: HTMLAttributes<HTMLDivElement>) { return <div className={cn('px-6 pt-6', className)} {...props} />; }
/** Main content region for a Card. */
export function CardBody({ className, ...props }: HTMLAttributes<HTMLDivElement>) { return <div className={cn('px-6 py-5', className)} {...props} />; }
/** Footer region for a Card, separated with a mist border. */
export function CardFooter({ className, ...props }: HTMLAttributes<HTMLDivElement>) { return <div className={cn('border-t border-mist-100 px-6 py-4', className)} {...props} />; }
