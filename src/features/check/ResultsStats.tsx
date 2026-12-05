import { Gauge, ScanEye, Target, Users } from 'lucide-react'
import { StatCard } from '@/components/ui/StatCard'
import type { CheckResults } from '@/types'

type ResultsStatsProps = { results: CheckResults; resolvedReads: number }

export function ResultsStats({ results, resolvedReads }: ResultsStatsProps) {
  const { test, section, summary, secureStudents, averageScore } = results
  const total = section.students.length
  const withAny = total - secureStudents.length
  const top = summary[0]
  // A read the teacher confirmed counts as high confidence from then on.
  const high = test.answers.filter((a) => a.confidence === 'high').length + resolvedReads
  const highPct = Math.round((high / test.answers.length) * 100)

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard
        label="Average score"
        value={`${averageScore}%`}
        caption={`${test.questions.length} questions`}
        icon={<Gauge />}
      />
      <StatCard
        label="Students with 1+ misconception"
        value={`${withAny} of ${total}`}
        caption={`${secureStudents.length} showed no misconception`}
        icon={<Users />}
      />
      <StatCard
        label="Most common misconception"
        value={top ? `${top.misconception.id} · ${top.count}` : 'None'}
        caption={top?.misconception.title.en}
        icon={<Target />}
      />
      <StatCard
        label="Answers read with high confidence"
        value={`${highPct}%`}
        caption={`${high} of ${test.answers.length} answers`}
        icon={<ScanEye />}
      />
    </div>
  )
}
