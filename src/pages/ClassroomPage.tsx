import { useLocation } from 'react-router-dom'
import { Skeleton } from '@/components/ui/Skeleton'
import { Classroom } from '@/features/practise/classroom/Classroom'
import { useAsync } from '@/lib/useAsync'
import { getPersonas, getSimScript } from '@/services/mockApi'
import type { PersonaId, Topic } from '@/types'

/** Router state sent by "Enter classroom" on the practice hub; all optional for deep links. */
type Launch = {
  topic?: Topic
  seats?: Partial<Record<PersonaId, string>>
  mode?: 'voice' | 'text'
}

const TOPIC: Record<Topic, string> = {
  fractions: 'Fractions: which is bigger, 1/2 or 1/3?',
  decimals: 'Decimals',
  ratio: 'Ratio',
}

export function ClassroomPage() {
  const launch = (useLocation().state ?? {}) as Launch
  const { data, error, reload } = useAsync(
    () => Promise.all([getPersonas(), getSimScript()]),
    'classroom',
  )

  if (error)
    return (
      <div
        role="alert"
        className="flex h-dvh flex-col items-center justify-center gap-3 p-6 text-center"
      >
        <p>Could not open the classroom: {error.message}</p>
        <button
          type="button"
          onClick={reload}
          className="min-h-11 font-semibold text-primary-700 underline"
        >
          Try again
        </button>
      </div>
    )

  if (!data)
    return (
      <div aria-busy="true" className="flex h-dvh flex-col gap-4 bg-chalk p-4">
        <span className="sr-only">Opening the classroom…</span>
        <Skeleton className="h-10 w-1/2 opacity-30" />
        <Skeleton className="h-40 w-full opacity-30" />
        <Skeleton className="h-48 w-full opacity-30" />
      </div>
    )

  const [personas, script] = data
  return (
    <Classroom
      personas={personas}
      script={script}
      topic={TOPIC[launch.topic ?? 'fractions']}
      seats={launch.seats}
      mode={launch.mode ?? 'voice'}
    />
  )
}
