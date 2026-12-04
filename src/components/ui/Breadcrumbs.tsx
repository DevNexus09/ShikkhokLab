import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { Crumb } from '@/types/ui'

export function Breadcrumbs({ items }: { items: Crumb[] }) {
  const last = items.length - 1
  return (
    <nav aria-label="Breadcrumb">
      <ol className="flex flex-wrap items-center gap-x-1 text-sm text-muted-600">
        {items.map((crumb, i) => (
          <li key={`${crumb.label}-${i}`} className="flex items-center gap-1">
            {i > 0 && <ChevronRight aria-hidden="true" className="size-4 text-muted-400" />}
            {crumb.to && i < last ? (
              <Link
                to={crumb.to}
                className="inline-flex min-h-11 items-center rounded underline-offset-4 hover:text-primary-700 hover:underline sm:min-h-0"
              >
                {crumb.label}
              </Link>
            ) : (
              <span aria-current={i === last ? 'page' : undefined} className="font-medium text-ink">
                {crumb.label}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  )
}
