import { useId, type ComponentProps, type ReactNode } from 'react'
import { cn } from '@/lib/cn'

type CheckboxProps = Omit<ComponentProps<'input'>, 'type'> & {
  label: ReactNode
  description?: ReactNode
}

export function Checkbox({ label, description, id, className, ...props }: CheckboxProps) {
  const autoId = useId()
  const inputId = id ?? autoId
  return (
    <label
      htmlFor={inputId}
      className={cn(
        'flex min-h-11 cursor-pointer items-start gap-3 py-2 has-disabled:cursor-not-allowed has-disabled:opacity-60',
        className,
      )}
    >
      <input
        id={inputId}
        type="checkbox"
        aria-describedby={description ? `${inputId}-desc` : undefined}
        className="mt-0.5 size-5 shrink-0 cursor-pointer accent-primary-600 disabled:cursor-not-allowed"
        {...props}
      />
      <span className="min-w-0">
        <span className="block font-medium text-ink">{label}</span>
        {description && (
          <span id={`${inputId}-desc`} className="block text-sm text-muted-600">
            {description}
          </span>
        )}
      </span>
    </label>
  )
}
