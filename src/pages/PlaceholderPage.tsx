import { Link } from 'react-router-dom'

// shortcut: one generic placeholder for every route; replace per page as screens get built
export function PlaceholderPage({ title }: { title: string }) {
  return (
    <main className="mx-auto max-w-3xl p-6">
      <h1 className="text-2xl font-semibold text-brand-700">{title}</h1>
      <p className="mt-2 text-slate-600">Placeholder page.</p>
      <Link
        to="/"
        className="mt-4 inline-flex min-h-11 items-center rounded text-brand-600 underline focus-visible:outline-2 focus-visible:outline-brand-600"
      >
        Back to home
      </Link>
    </main>
  )
}
