/** Shared by the offline demo's service modules. */
import { sections } from '@/data/classes'
import { misconceptionBank } from '@/data/misconceptionBank'
import type { DiagnosticTest, TestSummary } from '@/types'

let rollOnly = () => false
export const setRollOnly = (read: () => boolean) => {
  rollOnly = read
}

/** The same value with "Roll 7" for every student's name, as the real API does it. */
export function byRoll<T>(value: T): T {
  return JSON.parse(JSON.stringify(value), (_, v) =>
    v && typeof v === 'object' && 'roll' in v && 'name' in v
      ? { ...v, name: `Roll ${v.roll}`, nameBn: undefined }
      : v,
  )
}

/** Every call waits 300–900 ms so loading states are visible in the demo. */
export function respond<T>(value: T): Promise<T> {
  // ?demoError=1 forces every call to fail so the error states can be shown in a demo.
  const fail = new URLSearchParams(window.location.search).has('demoError')
  return new Promise((resolve, reject) =>
    setTimeout(
      () =>
        fail
          ? reject(new Error('Sample data could not be loaded.'))
          : resolve(value && rollOnly() ? byRoll(value) : value),
      300 + Math.random() * 600,
    ),
  )
}

export function notFound(what: string, id: string): Promise<never> {
  return new Promise((_, reject) =>
    setTimeout(
      () => reject(new Error(`${what} "${id}" was not found.`)),
      300 + Math.random() * 300,
    ),
  )
}

export function averageScore(test: DiagnosticTest): number {
  return Math.round((test.answers.filter((a) => a.correct).length / test.answers.length) * 100)
}

export function summarizeTest(test: DiagnosticTest): TestSummary {
  const section = sections.find((s) => s.id === test.sectionId)
  const counts = new Map<string, number>()
  for (const m of test.matches)
    counts.set(m.misconceptionId, (counts.get(m.misconceptionId) ?? 0) + 1)
  const [top] = [...counts].sort((a, b) => b[1] - a[1])
  return {
    id: test.id,
    title: test.title,
    topic: test.topic,
    sectionId: test.sectionId,
    sectionName: section?.name ?? test.sectionId,
    date: test.date,
    status: test.status,
    sheetsUploaded: test.sheetsUploaded,
    studentCount: section?.students.length ?? 0,
    averageScore: averageScore(test),
    topMisconceptionId: top?.[0],
    topMisconceptionTitle: misconceptionBank.find((b) => b.id === top?.[0])?.title.en,
    topMisconceptionCount: top?.[1] ?? 0,
    hasRecheck: Boolean(test.recheckId),
  }
}
