import { Skeleton } from '../ui/Skeleton';

export type DashboardSkeletonVariant = 'overview' | 'subscription' | 'table' | 'cards';

export function DashboardSkeleton({ variant, label }: { variant: DashboardSkeletonVariant; label: string }) {
  return <section role="status" aria-label={label} aria-busy="true" data-testid={`customer-${variant}-skeleton`} className="grid min-w-0 gap-6">
    <div className="grid gap-3"><Skeleton shape="text" className="h-9 w-48" /><Skeleton shape="text" className="w-72 max-w-full" /></div>
    {variant === 'overview'
      ? <>
        <div className="grid gap-4 lg:grid-cols-3">{Array.from({ length: 3 }, (_, index) => <Skeleton key={index} className="h-64 w-full" />)}</div>
        <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">{Array.from({ length: 2 }, (_, index) => <Skeleton key={index} className="h-72 w-full" />)}</div>
      </>
      : variant === 'subscription'
        ? <><Skeleton className="h-64 w-full" /><div className="grid gap-4 lg:grid-cols-3">{Array.from({ length: 3 }, (_, index) => <Skeleton key={index} className="h-80 w-full" />)}</div></>
        : variant === 'cards'
          ? <div className="grid gap-4 lg:grid-cols-3">{Array.from({ length: 3 }, (_, index) => <Skeleton key={index} className="h-80 w-full" />)}</div>
          : <Skeleton className="h-96 w-full" />}
  </section>;
}
