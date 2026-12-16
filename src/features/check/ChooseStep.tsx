import { Divide, Percent, Scale } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Select } from '@/components/ui/Select'
import { choiceCard } from '@/features/onboarding/choiceCard'
import { cn } from '@/lib/cn'
import type { ClassSection, Topic } from '@/types'

const TOPICS: {
  topic: Topic
  label: string
  bn: string
  icon: ReactNode
  ready: boolean
}[] = [
  { topic: 'fractions', label: 'Fractions', bn: 'ভগ্নাংশ', icon: <Divide />, ready: true },
  { topic: 'decimals', label: 'Decimals', bn: 'দশমিক', icon: <Percent />, ready: true },
  // shortcut: no ratio question set in the mock data yet; enable once one exists.
  { topic: 'ratio', label: 'Ratio', bn: 'অনুপাত', icon: <Scale />, ready: false },
]

type ChooseStepProps = {
  topic: Topic
  sectionId: string
  sections: ClassSection[] | undefined
  onTopic: (t: Topic) => void
  onSection: (id: string) => void
}

export function ChooseStep({ topic, sectionId, sections, onTopic, onSection }: ChooseStepProps) {
  return (
    <div className="space-y-6">
      <fieldset>
        <legend className="mb-3 text-sm font-semibold">Topic</legend>
        <div className="grid gap-3 sm:grid-cols-3">
          {TOPICS.map((t) => (
            <label
              key={t.topic}
              className={cn(
                choiceCard,
                'items-center',
                !t.ready && 'cursor-not-allowed opacity-60 hover:border-line',
              )}
            >
              <input
                type="radio"
                name="topic"
                value={t.topic}
                checked={topic === t.topic}
                disabled={!t.ready}
                onChange={() => onTopic(t.topic)}
                className="sr-only"
              />
              <span
                aria-hidden="true"
                className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-accent-100 [&>svg]:size-6"
              >
                {t.icon}
              </span>
              <span>
                <span className="block font-semibold">{t.label}</span>
                <span lang="bn" className="block text-sm text-muted-600">
                  {t.bn}
                </span>
                {!t.ready && (
                  <span className="block text-xs text-muted-600">Sheet coming soon</span>
                )}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <Select
        label="Section"
        value={sectionId}
        onChange={(e) => onSection(e.target.value)}
        disabled={!sections}
        className="sm:w-64"
      >
        {sections?.map((s) => (
          <option key={s.id} value={s.id}>
            {s.name} ({s.students.length} students)
          </option>
        ))}
      </Select>
      {sections?.length === 0 && (
        <p>
          You have no classes yet.{' '}
          <Link to="/app/settings#classes" className="font-semibold text-primary-700 underline">
            Add a class in Settings
          </Link>{' '}
          first.
        </p>
      )}
    </div>
  )
}
