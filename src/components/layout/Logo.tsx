import { cn } from '@/lib/cn'

/** Three chalk arcs closing a loop: Check, Practise, Prove. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={cn('size-9 shrink-0', className)}>
      <g fill="none" strokeWidth="4" strokeLinecap="round">
        <path d="M17.9 5.2A11 11 0 0 1 26.3 19.8" className="stroke-primary-600" />
        <path d="M24.4 23.1A11 11 0 0 1 7.6 23.1" className="stroke-accent-500" />
        <path d="M5.7 19.8A11 11 0 0 1 14.1 5.2" className="stroke-primary-800" />
      </g>
      <circle cx="16" cy="16" r="2.5" className="fill-accent-500" />
    </svg>
  )
}

export function Logo({ textClassName }: { textClassName?: string }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <LogoMark />
      <span className={cn('flex flex-col leading-none', textClassName)}>
        <span className="font-display text-lg font-bold tracking-tight text-ink">Shikkhok Lab</span>
        <span lang="bn" className="mt-1 text-xs font-medium text-muted-600">
          শিক্ষক ল্যাব
        </span>
      </span>
    </span>
  )
}
