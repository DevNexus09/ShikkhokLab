import { CheckCircle2, Circle, Map as MapIcon } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useRole } from '@/context/useRole'
import { Dropdown } from './Dropdown'
import { useSession } from './useSession'

const TEST = 't-7a-fractions'

/** The 8-minute demo path, in order. `sathi` opens the drawer instead of navigating. */
const STEPS = [
  { label: 'Check results', to: `/app/check/${TEST}` },
  { label: 'Rehearse this', to: `/app/practise?fromTest=${TEST}` },
  { label: 'Classroom with autopilot', to: '/app/practise/session/new?autopilot=1' },
  { label: 'Coach feedback', to: '/app/practise/feedback/s-new' },
  { label: 'Reteach pack', to: `/app/reteach/${TEST}` },
  { label: 'Prove', to: `/app/prove/${TEST}` },
  { label: 'Ask Sathi', sathi: true },
  { label: 'Principal dashboard', to: '/app/principal', role: 'principal' },
] as const

const rowClass =
  'flex min-h-11 w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm font-medium text-ink hover:bg-muted-100'

export function DemoTour({ onOpenSathi }: { onOpenSathi: () => void }) {
  const [done, setDone] = useState<ReadonlySet<number>>(new Set())
  const { role } = useRole()
  const { signInDemo } = useSession()
  const mark = (i: number) => setDone((d) => new Set(d).add(i))

  return (
    <Dropdown
      label="Demo tour"
      trigger={
        <>
          <MapIcon aria-hidden="true" />
          <span className="hidden text-sm font-semibold lg:inline">Demo tour</span>
        </>
      }
      triggerClassName="w-auto min-w-11 gap-2 px-2.5 lg:px-3"
    >
      <div className="border-b border-line px-4 py-3">
        <h2 className="font-semibold">Demo tour · 8 minutes</h2>
        <p className="text-sm text-muted-600">
          {done.size} of {STEPS.length} done
        </p>
      </div>
      <ol className="max-h-[60dvh] space-y-0.5 overflow-y-auto p-2">
        {STEPS.map((s, i) => {
          const body = (
            <>
              {done.has(i) ? (
                <CheckCircle2 aria-hidden="true" className="size-5 shrink-0 text-success-600" />
              ) : (
                <Circle aria-hidden="true" className="size-5 shrink-0 text-muted-500" />
              )}
              <span>
                {i + 1}. {s.label}
                {done.has(i) && <span className="sr-only"> (done)</span>}
              </span>
            </>
          )
          const stepRole = 'role' in s ? s.role : 'teacher'
          return (
            <li key={s.label}>
              {'sathi' in s ? (
                <button
                  type="button"
                  data-close
                  className={rowClass}
                  onClick={() => {
                    mark(i)
                    onOpenSathi()
                  }}
                >
                  {body}
                </button>
              ) : (
                <Link
                  to={s.to}
                  className={rowClass}
                  onClick={(e) => {
                    mark(i)
                    if (role === stepRole) return
                    e.preventDefault()
                    void signInDemo(stepRole, s.to)
                  }}
                >
                  {body}
                </Link>
              )}
            </li>
          )
        })}
      </ol>
    </Dropdown>
  )
}
