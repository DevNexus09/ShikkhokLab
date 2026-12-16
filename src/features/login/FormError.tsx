export function FormError({ children }: { children?: string }) {
  if (!children) return null
  return (
    <p
      role="alert"
      className="rounded-lg bg-danger-50 px-4 py-3 text-sm font-medium text-danger-700"
    >
      {children}
    </p>
  )
}
