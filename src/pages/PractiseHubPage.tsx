import { Sparkles } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { ErrorState } from '@/components/ui/ErrorState'
import { PageHeader } from '@/components/ui/PageHeader'
import { Skeleton } from '@/components/ui/Skeleton'
import { NewSessionCard, type Seed } from '@/features/practise/NewSessionCard'
import { PastSessions } from '@/features/practise/PastSessions'
import { ProgressCard } from '@/features/practise/ProgressCard'
import { useAsync } from '@/lib/useAsync'
import { getBank, getCheckResults, getPersonas, getSessions } from '@/services/api'
import type { CheckResults, Misconception } from '@/types'

const SEED_TOP = 3

/** ?fromTest=<id> seeds the class's top misconceptions; ?misconception=A,B seeds a hand-picked set. */
function useSeed(bank: Misconception[] | undefined) {
  const [params] = useSearchParams()
  const fromTest = params.get('fromTest')
  const listed = params.get('misconception')?.split(',').filter(Boolean) ?? []
  const test = useAsync<CheckResults | null>(
    () => (fromTest ? getCheckResults(fromTest) : Promise.resolve(null)),
    `seed:${fromTest}`,
  )

  if (test.loading || !bank) return { loading: true as const }
  if (test.data) {
    const top = test.data.summary.slice(0, SEED_TOP)
    const seed: Seed = {
      topic: test.data.test.topic,
      ids: top.map((s) => s.misconception.id),
      weights: Object.fromEntries(top.map((s) => [s.misconception.id, s.count])),
      testId: test.data.test.id,
    }
    const topic = test.data.test.topic
    return {
      seed,
      from: `${test.data.section.classLevel}${test.data.section.section} ${topic[0].toUpperCase()}${topic.slice(1)}`,
    }
  }
  const ids = listed.filter((id) => bank.some((m) => m.id === id))
  const topic = bank.find((m) => m.id === ids[0])?.topic
  return { seed: topic ? { topic, ids, weights: {} } : undefined }
}

export function PractiseHubPage() {
  const bank = useAsync(getBank, 'bank')
  const personas = useAsync(getPersonas, 'personas')
  const sessions = useAsync(getSessions, 'sessions')
  const seeding = useSeed(bank.data)

  return (
    <div className="space-y-6">
      <PageHeader
        title="Practise: rehearse with AI students"
        subtitle="Try your reteach on a simulated class first. The coach scores you against the rubric, with quotes."
      />

      {'from' in seeding && seeding.from && (
        <p className="flex items-start gap-3 rounded-xl border border-accent-300 bg-accent-50 p-4 text-accent-900">
          <Sparkles aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
          <span>
            <strong>Seeded from {seeding.from}:</strong> your class's top {SEED_TOP} misconceptions,
            in the same proportions.
          </span>
        </p>
      )}

      {bank.error || personas.error || sessions.error ? (
        <ErrorState
          error={bank.error ?? personas.error ?? sessions.error}
          onRetry={() => [bank, personas, sessions].forEach((q) => q.reload())}
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="min-w-0 lg:col-span-8">
            {seeding.loading || !personas.data || !bank.data ? (
              <Skeleton className="h-[40rem] w-full" />
            ) : (
              <NewSessionCard
                key={seeding.seed?.ids.join(',') ?? 'blank'}
                bank={bank.data}
                personas={personas.data}
                seed={seeding.seed}
              />
            )}
          </div>
          {/* Wrapper spans the first row only, so the sticky card stops before Past sessions. */}
          <div className="lg:col-span-4">
            <ProgressCard className="lg:sticky lg:top-24" />
          </div>
          <div className="min-w-0 lg:col-span-12">
            {sessions.data ? (
              <PastSessions sessions={sessions.data} />
            ) : (
              <Skeleton className="h-64 w-full" />
            )}
          </div>
        </div>
      )}
    </div>
  )
}
