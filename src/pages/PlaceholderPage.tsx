import { Link } from 'react-router-dom'

// shortcut: one generic placeholder for every route; replace per page as screens get built
export function PlaceholderPage({ title }: { title: string }) {
  return (
    <div>
      <h1 className="font-display text-2xl font-semibold text-ink">{title}</h1>
      <p className="mt-2 text-muted-600">Placeholder page.</p>
      <Link
        to="/"
        className="mt-4 inline-flex min-h-11 items-center rounded font-medium text-primary-700 underline"
      >
        Back to home
      </Link>
    </div>
  )
}
