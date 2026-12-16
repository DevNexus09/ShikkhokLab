import { useEffect } from 'react'
import { useRouteError } from 'react-router-dom'
import { ErrorState } from '@/components/ui/ErrorState'
import { report } from '@/lib/reportErrors'

/** Shown instead of a page that threw an error. */
export function PageCrashed() {
  const error = useRouteError()
  useEffect(() => report(error), [error])
  return (
    <main id="main" tabIndex={-1} className="p-6 outline-none">
      <ErrorState
        title="This page stopped working"
        error={new Error('We have been told. Reload the page to go on.')}
        onRetry={() => window.location.reload()}
      />
    </main>
  )
}
