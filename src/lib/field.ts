export const fieldClasses =
  'block w-full rounded-lg border border-line-strong bg-white px-3 text-ink placeholder:text-muted-500 transition-colors hover:border-muted-600 aria-invalid:border-danger-600 disabled:cursor-not-allowed disabled:bg-muted-50 disabled:text-muted-500'

export function describedBy(id: string, hint?: string, error?: string): string | undefined {
  const ids = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean)
  return ids.length ? ids.join(' ') : undefined
}
