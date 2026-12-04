import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { cn } from '@/lib/cn'

export type TabItem = { id: string; label: ReactNode; content: ReactNode; icon?: ReactNode }

type TabsProps = {
  items: TabItem[]
  /** Accessible name for the tab list. */
  label: string
  value?: string
  defaultValue?: string
  onValueChange?: (id: string) => void
  className?: string
}

const moves: Record<string, (i: number, n: number) => number> = {
  ArrowRight: (i, n) => (i + 1) % n,
  ArrowLeft: (i, n) => (i - 1 + n) % n,
  Home: () => 0,
  End: (_i, n) => n - 1,
}

export function Tabs({ items, label, value, defaultValue, onValueChange, className }: TabsProps) {
  const baseId = useId()
  const [inner, setInner] = useState(defaultValue ?? items[0]?.id)
  const active = value ?? inner
  const tabRefs = useRef(new Map<string, HTMLButtonElement>())

  function select(id: string) {
    setInner(id)
    onValueChange?.(id)
  }

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const move = moves[e.key]
    if (!move) return
    e.preventDefault()
    const next =
      items[
        move(
          items.findIndex((t) => t.id === active),
          items.length,
        )
      ]
    select(next.id)
    tabRefs.current.get(next.id)?.focus()
  }

  const current = items.find((t) => t.id === active)

  return (
    <div className={className}>
      <div
        role="tablist"
        aria-label={label}
        onKeyDown={onKeyDown}
        className="flex gap-1 overflow-x-auto shadow-[inset_0_-1px_0_var(--color-line)]"
      >
        {items.map((tab) => {
          const selected = tab.id === active
          return (
            <button
              key={tab.id}
              ref={(el) => {
                if (el) tabRefs.current.set(tab.id, el)
                else tabRefs.current.delete(tab.id)
              }}
              type="button"
              role="tab"
              id={`${baseId}-tab-${tab.id}`}
              aria-selected={selected}
              aria-controls={`${baseId}-panel-${tab.id}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => select(tab.id)}
              className={cn(
                'inline-flex min-h-11 items-center gap-2 border-b-2 px-4 text-sm font-semibold whitespace-nowrap transition-colors [&_svg]:size-4',
                selected
                  ? 'border-primary-600 text-primary-700'
                  : 'border-transparent text-muted-600 hover:text-ink',
              )}
            >
              {tab.icon}
              {tab.label}
            </button>
          )
        })}
      </div>
      {current && (
        <div
          role="tabpanel"
          id={`${baseId}-panel-${current.id}`}
          aria-labelledby={`${baseId}-tab-${current.id}`}
          tabIndex={0}
          className="pt-4"
        >
          {current.content}
        </div>
      )}
    </div>
  )
}
