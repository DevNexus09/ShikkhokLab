import { ChevronDown } from 'lucide-react'
import { useId, type ComponentProps } from 'react'
import { cn } from '@/lib/cn'
import { describedBy, fieldClasses } from '@/lib/field'
import { Field } from './Field'

type SelectProps = ComponentProps<'select'> & {
  label: string
  hint?: string
  error?: string
  hideLabel?: boolean
}

export function Select({
  label,
  hint,
  error,
  hideLabel,
  id,
  className,
  children,
  ...props
}: SelectProps) {
  const autoId = useId()
  const selectId = id ?? autoId
  return (
    <Field id={selectId} label={label} hint={hint} error={error} hideLabel={hideLabel}>
      <div className="relative">
        <select
          id={selectId}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(selectId, hint, error)}
          className={cn(fieldClasses, 'min-h-11 cursor-pointer appearance-none pr-10', className)}
          {...props}
        >
          {children}
        </select>
        <ChevronDown
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-600"
        />
      </div>
    </Field>
  )
}
