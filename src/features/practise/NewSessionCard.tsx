import { DoorOpen, Keyboard, Mic } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { SegmentedControl, type SegmentOption } from '@/components/ui/SegmentedControl'
import { Select } from '@/components/ui/Select'
import { cn } from '@/lib/cn'
import type { Misconception, Persona, Topic } from '@/types'
import { assignSeats } from './assignSeats'
import { PersonaPreview } from './PersonaPreview'

type Difficulty = 'cooperative' | 'typical' | 'difficult'
type Mode = 'voice' | 'text'
type Duration = '5' | '10' | '15'

const DIFFICULTY: SegmentOption<Difficulty>[] = [
  {
    value: 'cooperative',
    label: 'Cooperative',
    description: 'Students answer when asked and come round quickly once they see why.',
  },
  {
    value: 'typical',
    label: 'Typical',
    description: 'A normal class: some shout out, some stay quiet, a few hold on to their idea.',
  },
  {
    value: 'difficult',
    label: 'Difficult',
    description:
      'Students defend wrong ideas, talk over each other and drift off if you lose them.',
  },
]
const MODE: SegmentOption<Mode>[] = [
  {
    value: 'voice',
    label: 'Voice (Bangla)',
    icon: <Mic />,
    description: 'Speak to the class; students answer aloud in Bangla.',
  },
  {
    value: 'text',
    label: 'Text',
    icon: <Keyboard />,
    description: 'Type instead, for noisy rooms. Students still answer in Bangla.',
  },
]
const DURATION: SegmentOption<Duration>[] = [
  { value: '5', label: '5 min' },
  { value: '10', label: '10 min' },
  { value: '15', label: '15 min' },
]
const MAX_PICKS = 5

export type Seed = { topic: Topic; ids: string[]; weights: Record<string, number> }

type NewSessionCardProps = { bank: Misconception[]; personas: Persona[]; seed?: Seed }

export function NewSessionCard({ bank, personas, seed }: NewSessionCardProps) {
  const navigate = useNavigate()
  const [topic, setTopic] = useState<Topic>(seed?.topic ?? 'fractions')
  const [picked, setPicked] = useState<string[]>(seed?.ids ?? [])
  const [difficulty, setDifficulty] = useState<Difficulty>('typical')
  const [mode, setMode] = useState<Mode>('voice')
  const [duration, setDuration] = useState<Duration>('10')

  const options = bank.filter((m) => m.topic === topic)
  const seats = assignSeats(personas, picked, seed?.weights)

  function toggle(id: string) {
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))
  }

  return (
    <Card>
      <CardHeader
        title="Start a new session"
        description="Five simulated students, each holding a real misconception. Nothing you say is recorded."
      />
      <div className="space-y-6 p-4 sm:p-5">
        <Select
          label="Topic"
          value={topic}
          onChange={(e) => {
            setTopic(e.target.value as Topic)
            setPicked([])
          }}
          className="sm:w-64"
        >
          <option value="fractions">Fractions</option>
          <option value="decimals">Decimals</option>
          <option value="ratio">Ratio</option>
        </Select>

        <fieldset>
          <legend className="mb-2 text-sm font-semibold">
            Misconceptions to rehearse{' '}
            <span className="font-normal text-muted-600">
              ({picked.length} of up to {MAX_PICKS})
            </span>
          </legend>
          <div className="flex flex-wrap gap-2">
            {options.length === 0 && (
              <p className="text-sm text-muted-600">
                No misconceptions in the bank for this topic yet.
              </p>
            )}
            {options.map((m) => {
              const on = picked.includes(m.id)
              return (
                <button
                  key={m.id}
                  type="button"
                  aria-pressed={on}
                  disabled={!on && picked.length >= MAX_PICKS}
                  onClick={() => toggle(m.id)}
                  className={cn(
                    'inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3 text-left text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-9',
                    on
                      ? 'border-primary-600 bg-primary-50 font-semibold text-primary-800'
                      : 'border-line-strong bg-white text-ink hover:border-primary-300',
                  )}
                >
                  <span className="font-mono text-xs">{m.id}</span> {m.title.en}
                </button>
              )
            })}
          </div>
        </fieldset>

        <SegmentedControl
          label="Class difficulty"
          options={DIFFICULTY}
          value={difficulty}
          onChange={setDifficulty}
        />
        <div className="grid gap-6 sm:grid-cols-2">
          <SegmentedControl label="Mode" options={MODE} value={mode} onChange={setMode} />
          <SegmentedControl
            label="Duration"
            options={DURATION}
            value={duration}
            onChange={setDuration}
          />
        </div>

        <PersonaPreview personas={personas} seats={seats} bank={bank} />

        <div className="flex justify-end border-t border-line pt-5">
          <Button
            size="lg"
            iconLeft={<DoorOpen />}
            disabled={picked.length === 0}
            title={picked.length === 0 ? 'Pick at least one misconception' : undefined}
            onClick={() =>
              navigate('/app/practise/session/new', {
                state: {
                  topic,
                  misconceptionIds: picked,
                  seats,
                  difficulty,
                  mode,
                  minutes: Number(duration),
                },
              })
            }
            className="w-full sm:w-auto"
          >
            Enter classroom
          </Button>
        </div>
      </div>
    </Card>
  )
}
