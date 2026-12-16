import { TOPIC_LABEL } from '@/features/check/checkFormat'
import { useAsync } from '@/lib/useAsync'
import { getPackStatus, getReChecks, getSessions } from '@/services/api'
import type { PackStatus, ReCheckRow, SessionSummary, TestSummary } from '@/types'

export type LoopStatus = 'done' | 'active' | 'todo'

export interface LoopStep {
  label: string
  detail: string
  to: string
  status: LoopStatus
}

/** The demo class's story. A real teacher's steps come from useLoop. */
export const DEMO_LOOP: LoopStep[] = [
  { label: 'Check', detail: 'Diagnostic marked', to: '/app/check/t-7a-fractions', status: 'done' },
  { label: 'Practise', detail: '4 rehearsals', to: '/app/practise', status: 'done' },
  { label: 'Teach', detail: 'Reteach lesson', to: '/app/reteach/t-7a-fractions', status: 'active' },
  { label: 'Prove', detail: 'Run the re-check', to: '/app/prove', status: 'todo' },
]

export const subjectOf = (test: TestSummary): string =>
  `${test.sectionName} · ${TOPIC_LABEL[test.topic]}`

/** Where a teacher is on the way from their newest test to its before and after. */
export function loopSteps(
  test: TestSummary,
  rehearsals: number,
  pack: PackStatus['status'],
  recheck: ReCheckRow['recheck'] | undefined,
): LoopStep[] {
  const proved = recheck?.status === 'results-in'
  const steps = [
    { label: 'Check', detail: 'Sheets read', to: `/app/check/${test.id}`, done: true },
    {
      label: 'Practise',
      detail: rehearsals === 1 ? '1 rehearsal' : `${rehearsals} rehearsals`,
      to: `/app/practise?fromTest=${test.id}`,
      done: rehearsals > 0,
    },
    {
      label: 'Teach',
      detail: pack === 'ready' ? 'Reteach pack ready' : 'Get the reteach pack',
      to: `/app/reteach/${test.id}`,
      done: pack === 'ready',
    },
    {
      label: 'Prove',
      detail: proved ? 'Results in' : 'Run the re-check',
      to: proved ? `/app/prove/${test.id}` : `/app/prove?test=${test.id}`,
      done: proved,
    },
  ]
  const next = steps.findIndex((s) => !s.done)
  return steps.map(({ done, ...step }, i) => ({
    ...step,
    status: done ? 'done' : i === next ? 'active' : 'todo',
  }))
}

/** The steps for `test`, and the newest test with a finished re-check. Undefined while loading. */
export function useLoop(test: TestSummary | undefined) {
  const { data } = useAsync(
    async (): Promise<[PackStatus, ReCheckRow[], SessionSummary[]] | undefined> =>
      test && Promise.all([getPackStatus(test.id), getReChecks(), getSessions()]),
    `loop:${test?.id}`,
  )
  if (!test || !data) return undefined
  const [pack, rechecks, sessions] = data
  const since = sessions.filter((s) => s.topic === test.topic && s.date >= test.date).length
  const recheck = rechecks.find((r) => r.recheck.testId === test.id)?.recheck
  return {
    steps: loopSteps(test, since, pack.status, recheck),
    proved: rechecks.find((r) => r.recheck.status === 'results-in')?.test,
  }
}
