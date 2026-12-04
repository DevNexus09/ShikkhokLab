import { useId, type ComponentProps } from 'react'
import { cn } from '@/lib/cn'
import { describedBy, fieldClasses } from '@/lib/field'
import { Field } from './Field'

type TextareaProps = ComponentProps<'textarea'> & {
  label: string
  hint?: string
  error?: string
  hideLabel?: boolean
}

export function Textarea({
  label,
  hint,
  error,
  hideLabel,
  id,
  className,
  ...props
}: TextareaProps) {
  const autoId = useId()
  const inputId = id ?? autoId
  return (
    <Field id={inputId} label={label} hint={hint} error={error} hideLabel={hideLabel}>
      <textarea
        id={inputId}
        rows={4}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(inputId, hint, error)}
        className={cn(fieldClasses, 'min-h-24 py-2 leading-relaxed', className)}
        {...props}
      />
    </Field>
  )
}
