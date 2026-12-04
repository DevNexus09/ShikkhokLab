import { Check, Keyboard } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import type { LowConfidenceRead, Student } from '@/types'
import { HandwritingCrop } from './HandwritingCrop'
import { MathText } from './MathText'

type ReadCheckCardProps = {
  read: LowConfidenceRead
  student: Student | undefined
  onResolve: (answer: string) => void
}

export function ReadCheckCard({ read, student, onResolve }: ReadCheckCardProps) {
  const [typing, setTyping] = useState(false)
  const [typed, setTyped] = useState('')
  const reads = [read.readAs, read.alternatives[0] ?? read.readAs]
  const who = student ? `${student.name}, roll ${student.roll}` : read.studentId

  function submit(e: FormEvent) {
    e.preventDefault()
    if (typed.trim()) onResolve(typed.trim())
  }

  return (
    <Card className="flex flex-col gap-3 p-4">
      <div>
        <p className="font-semibold">
          Q{read.questionNumber} · {who}
        </p>
        <p className="text-sm text-muted-600">{read.reason}</p>
      </div>
      <HandwritingCrop
        answer={read.readAs}
        label={`Photo crop of ${who}'s answer to question ${read.questionNumber}`}
      />
      <dl className="grid grid-cols-2 gap-2 text-center">
        {reads.map((r, i) => (
          <div key={i} className="rounded-lg bg-muted-50 px-2 py-2">
            <dt className="text-xs font-medium text-muted-600">Read {i + 1}</dt>
            <dd className="text-lg font-semibold">
              <MathText text={r} />
            </dd>
          </div>
        ))}
      </dl>

      {typing ? (
        <form onSubmit={submit} className="flex items-end gap-2">
          <div className="min-w-0 flex-1">
            <Input
              label="Correct answer"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              placeholder="e.g. 1/3"
              autoFocus
            />
          </div>
          <Button type="submit" disabled={!typed.trim()}>
            Save
          </Button>
        </form>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          {reads.map((r, i) => (
            <Button
              key={i}
              size="sm"
              variant={i === 0 ? 'secondary' : 'outline'}
              onClick={() => onResolve(r)}
            >
              <Check aria-hidden="true" /> Accept read {i + 1}
            </Button>
          ))}
          <Button
            size="sm"
            variant="ghost"
            iconLeft={<Keyboard />}
            onClick={() => setTyping(true)}
            className="col-span-2"
          >
            Type correct answer
          </Button>
        </div>
      )}
    </Card>
  )
}
