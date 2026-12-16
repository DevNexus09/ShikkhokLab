import { WifiOff } from 'lucide-react'
import { cn } from '@/lib/cn'
import type { ConnectionState } from '../useClassroom'

type ConnectionBannerProps = { connection: ConnectionState; started: boolean }

/** Says so when the class cannot hear the teacher. Nothing is shown while all is well. */
export function ConnectionBanner({ connection, started }: ConnectionBannerProps) {
  if (connection.state === 'open') return null
  const closed = connection.state === 'closed'
  const waiting = started ? 'Connection lost. Coming back…' : 'Opening the classroom…'
  return (
    <p
      role={closed ? 'alert' : 'status'}
      className={cn(
        'flex items-center justify-center gap-2 px-3 py-2 text-center text-sm font-semibold',
        closed ? 'bg-danger-50 text-danger-700' : 'bg-accent-100 text-accent-900',
      )}
    >
      <WifiOff aria-hidden="true" className="size-4 shrink-0" />
      {closed ? connection.why || 'The lesson cannot go on here.' : waiting}
    </p>
  )
}
