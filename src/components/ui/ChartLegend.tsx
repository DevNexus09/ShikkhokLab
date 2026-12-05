import { cn } from '@/lib/cn'

type LegendItem = { key: string; label: string; color: string }

type ChartLegendProps = {
  items: LegendItem[]
  /** Pass to make items toggle buttons; omit for a static legend. */
  hidden?: Set<string>
  onToggle?: (key: string) => void
}

/** Legend below the chart. Text stays ink; the swatch carries identity. */
export function ChartLegend({ items, hidden, onToggle }: ChartLegendProps) {
  return (
    <ul className="flex flex-wrap gap-x-1 gap-y-1 text-sm" aria-label="Legend">
      {items.map((it) => {
        const off = hidden?.has(it.key)
        const swatch = (
          <span
            aria-hidden="true"
            className="h-1 w-4 shrink-0 rounded-full"
            style={{ background: off ? 'var(--color-line-strong)' : it.color }}
          />
        )
        return (
          <li key={it.key}>
            {onToggle ? (
              <button
                type="button"
                aria-pressed={!off}
                onClick={() => onToggle(it.key)}
                className={cn(
                  'inline-flex min-h-11 items-center gap-2 rounded-md px-2 hover:bg-muted-100 sm:min-h-8',
                  off ? 'text-muted-500 line-through' : 'text-ink',
                )}
              >
                {swatch}
                {it.label}
              </button>
            ) : (
              <span className="inline-flex min-h-8 items-center gap-2 px-2 text-ink">
                {swatch}
                {it.label}
              </span>
            )}
          </li>
        )
      })}
    </ul>
  )
}
