import { useId, type ReactNode } from 'react'
import { cn } from '@/lib/cn'

export type SegmentOption<T extends string> = {
  value: T
  label: ReactNode
  description?: ReactNode
  icon?: ReactNode
}

type SegmentedControlProps<T extends string> = {
  label: string
  options: SegmentOption<T>[]
  value: T
  onChange: (value: T) => void
  className?: string
}

/** Native radio group styled as joined segments; arrow keys move between options for free. */
export function SegmentedControl<T extends string>({
  label,
  options,
  value,
  onChange,
  className,
}: SegmentedControlProps<T>) {
  const name = useId()
  return (
    <fieldset className={className}>
      <legend className="mb-2 text-sm font-semibold">{label}</legend>
      <div
        className="grid gap-1 rounded-xl bg-muted-100 p-1"
        style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
      >
        {options.map((o) => (
          <label
            key={o.value}
            className={cn(
              'flex min-h-11 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-lg px-2 py-2 text-center text-sm transition-colors',
              'has-checked:bg-white has-checked:text-primary-800 has-checked:shadow-soft',
              'text-muted-700 hover:text-ink',
              'has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary-600',
            )}
          >
            <input
              type="radio"
              name={name}
              value={o.value}
              checked={value === o.value}
              onChange={() => onChange(o.value)}
              className="sr-only"
            />
            <span className="flex items-center gap-1.5 font-semibold [&_svg]:size-4">
              {o.icon}
              {o.label}
            </span>
          </label>
        ))}
      </div>
      {options.find((o) => o.value === value)?.description && (
        <p className="mt-2 text-sm text-muted-600" aria-live="polite">
          {options.find((o) => o.value === value)?.description}
        </p>
      )}
    </fieldset>
  )
}
