import { cn } from '@/lib/cn'

/** Decorative only: wrap loading regions in an element with aria-busy="true". */
export function Skeleton({ className }: { className?: string }) {
  return (
    <div aria-hidden="true" className={cn('animate-pulse rounded-md bg-muted-200', className)} />
  )
}
