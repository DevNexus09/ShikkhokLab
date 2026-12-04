import { Divide, Percent, Scale } from 'lucide-react'
import type { ReactNode } from 'react'
import { Skeleton } from '@/components/ui/Skeleton'
import { useAsync } from '@/lib/useAsync'
import { getBank } from '@/services/mockApi'
import type { Topic } from '@/types'
import type { StepProps } from './AboutStep'
import { choiceCard } from './choiceCard'

const TOPICS: { topic: Topic; label: string; bn: string; icon: ReactNode }[] = [
  { topic: 'fractions', label: 'Fractions', bn: 'ভগ্নাংশ', icon: <Divide /> },
  { topic: 'decimals', label: 'Decimals', bn: 'দশমিক', icon: <Percent /> },
  { topic: 'ratio', label: 'Ratio', bn: 'অনুপাত', icon: <Scale /> },
]

export function TopicsStep({ draft, update, error }: StepProps) {
  const { data: bank } = useAsync(getBank, 'bank')

  function toggle(topic: Topic, on: boolean) {
    update({ topics: on ? [...draft.topics, topic] : draft.topics.filter((t) => t !== topic) })
  }

  return (
    <fieldset className="space-y-3">
      <legend className="mb-3 text-sm font-semibold">Which topics do you want to work on?</legend>
      <div className="grid gap-3 sm:grid-cols-3">
        {TOPICS.map((t) => {
          const count = bank?.filter((m) => m.topic === t.topic).length
          return (
            <label key={t.topic} className={`${choiceCard} flex-col`}>
              <input
                type="checkbox"
                checked={draft.topics.includes(t.topic)}
                onChange={(e) => toggle(t.topic, e.target.checked)}
                className="sr-only"
              />
              <span
                aria-hidden="true"
                className="flex size-11 items-center justify-center rounded-lg bg-accent-100 text-ink [&>svg]:size-6"
              >
                {t.icon}
              </span>
              <span>
                <span className="block font-display text-lg font-semibold">{t.label}</span>
                <span lang="bn" className="block text-sm text-muted-600">
                  {t.bn}
                </span>
              </span>
              {count === undefined ? (
                <Skeleton className="h-5 w-32" />
              ) : (
                <span className="text-sm font-medium text-primary-800">
                  {count} misconceptions in the bank
                </span>
              )}
            </label>
          )
        })}
      </div>
      {error && (
        <p role="alert" className="text-sm font-medium text-danger-700">
          {error}
        </p>
      )}
    </fieldset>
  )
}
