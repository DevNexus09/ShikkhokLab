import { AlertTriangle } from 'lucide-react'
import { Button } from './Button'
import { EmptyState } from './EmptyState'

type ErrorStateProps = {
  title?: string
  error?: Error
  onRetry?: () => void
}

/** Shown when a mock API call fails (force it with ?demoError=1). */
export function ErrorState({
  title = 'Could not load this page',
  error,
  onRetry,
}: ErrorStateProps) {
  const forced = new URLSearchParams(window.location.search).has('demoError')
  return (
    <div role="alert">
      <EmptyState
        icon={<AlertTriangle />}
        title={title}
        description={
          forced
            ? 'Demo error forced by ?demoError=1. Remove it from the address to load the data.'
            : (error?.message ?? 'Please check your connection and try again.')
        }
        action={
          onRetry && (
            <Button variant="outline" onClick={onRetry}>
              Try again
            </Button>
          )
        }
        className="border-danger-200"
      />
    </div>
  )
}
