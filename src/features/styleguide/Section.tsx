import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

type SectionProps = { id: string; title: string; description?: string; children: ReactNode }

export function Section({ id, title, description, children }: SectionProps) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-6">
      <h2 id={`${id}-title`} className="text-xl font-bold text-ink sm:text-2xl">
        {title}
      </h2>
      {description && <p className="mt-1 text-muted-600">{description}</p>}
      <div className="mt-5 space-y-8 rounded-xl border border-line bg-white p-4 shadow-soft sm:p-6">
        {children}
      </div>
    </section>
  )
}

type DemoProps = { label: string; children: ReactNode; className?: string }

export function Demo({ label, children, className }: DemoProps) {
  return (
    <div>
      <h3 className="mb-3 font-body text-xs font-semibold tracking-wider text-muted-600 uppercase">
        {label}
      </h3>
      <div className={cn('flex flex-wrap items-center gap-3', className)}>{children}</div>
    </div>
  )
}
