import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { ErrorState } from '@/components/ui/ErrorState'
import { useRole } from '@/context/useRole'
import { RouteFallback } from './RootLayout'

type ProtectedRouteProps = {
  beforeOnboarding?: boolean
  /** For our own staff only, who may not belong to a school. */
  platformAdmin?: boolean
}

/** Wraps routes that need sign-in. The server checks every request too; this only picks the page. */
export function ProtectedRoute({ beforeOnboarding, platformAdmin }: ProtectedRouteProps) {
  const { account, error, reload } = useRole()
  const { pathname, search, hash } = useLocation()

  if (error)
    return (
      <main id="main" tabIndex={-1} className="p-6 outline-none">
        <ErrorState error={error} onRetry={reload} />
      </main>
    )
  if (account === undefined) return <RouteFallback />
  if (account === null)
    return <Navigate to="/login" replace state={{ from: pathname + search + hash }} />
  if (platformAdmin) return account.isPlatformAdmin ? <Outlet /> : <Navigate to="/app" replace />
  if (!account.onboarded && !beforeOnboarding) return <Navigate to="/onboarding" replace />
  return <Outlet />
}
