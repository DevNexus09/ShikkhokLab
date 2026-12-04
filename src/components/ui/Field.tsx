import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

type FieldProps = {
  id: string
  label: string
  hint?: string
  error?: string
  hideLabel?: boolean
  children: ReactNode
}

export function Field({ id, label, hint, error, hideLabel, children }: FieldProps) {
  return (
    <div className="space-y-1.5">
      <label
        htmlFor={id}
        className={cn('block text-sm font-semibold text-ink', hideLabel && 'sr-only')}
      >
        {label}
      </label>
      {children}
      {hint && (
        <p id={`${id}-hint`} className="text-sm text-muted-600">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="text-sm font-medium text-danger-700">
          {error}
        </p>
      )}
    </div>
  )
}
