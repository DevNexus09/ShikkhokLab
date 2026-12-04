import { useId, type ComponentProps } from 'react'
import { cn } from '@/lib/cn'
import { describedBy, fieldClasses } from '@/lib/field'
import { Field } from './Field'

type InputProps = ComponentProps<'input'> & {
  label: string
  hint?: string
  error?: string
  hideLabel?: boolean
}

export function Input({ label, hint, error, hideLabel, id, className, ...props }: InputProps) {
  const autoId = useId()
  const inputId = id ?? autoId
  return (
    <Field id={inputId} label={label} hint={hint} error={error} hideLabel={hideLabel}>
      <input
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(inputId, hint, error)}
        className={cn(fieldClasses, 'min-h-11', className)}
        {...props}
      />
    </Field>
  )
}
