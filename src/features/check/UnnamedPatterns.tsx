import { Sparkles, Tag } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { Textarea } from '@/components/ui/Textarea'
import { useToast } from '@/context/useToast'
import { messageOf } from '@/lib/validate'
import { nameCluster } from '@/services/api'
import type { DiagnosticQuestion, UnmatchedCluster } from '@/types'
import { MathText } from './MathText'

type UnnamedPatternsProps = { clusters: UnmatchedCluster[]; questions: DiagnosticQuestion[] }

export function UnnamedPatterns({ clusters, questions }: UnnamedPatternsProps) {
  const { toast } = useToast()
  const [named, setNamed] = useState<Record<string, string>>({})
  const [editing, setEditing] = useState<UnmatchedCluster>()
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [error, setError] = useState<string>()
  const [busy, setBusy] = useState(false)

  function open(c: UnmatchedCluster) {
    setEditing(c)
    setTitle(c.suggestedName ?? '')
    setDescription(c.note)
    setError(undefined)
  }

  async function save(e: FormEvent) {
    e.preventDefault()
    if (!editing) return
    if (!title.trim()) return setError('Give the misconception a short name.')
    setBusy(true)
    try {
      await nameCluster(editing.id, title.trim(), description.trim())
    } catch (failure) {
      return setError(messageOf(failure))
    } finally {
      setBusy(false)
    }
    setNamed((n) => ({ ...n, [editing.id]: title.trim() }))
    setEditing(undefined)
    toast({ title: 'Added to your bank as draft', description: title.trim(), tone: 'success' })
  }

  return (
    <>
      <ul className="grid gap-4 md:grid-cols-2">
        {clusters.map((c) => {
          const name = named[c.id] ?? (c.bankEntryId && c.suggestedName)
          const q = questions.find((x) => x.number === c.questionNumber)
          return (
            <li key={c.id}>
              <Card className="flex h-full flex-col gap-3 p-4">
                <p className="font-semibold">
                  {c.studentIds.length} students wrote{' '}
                  <span className="text-danger-700">
                    <MathText text={c.answer} variant="inline" />
                  </span>{' '}
                  for Q{c.questionNumber}
                  {q && (
                    <>
                      {' '}
                      (<MathText text={q.prompt.replace(/ = \?$/, '')} variant="inline" />)
                    </>
                  )}
                </p>
                <p className="flex-1 text-sm text-muted-700">{c.note}</p>
                {name ? (
                  <Badge tone="success" icon={<Tag />}>
                    Draft in bank: {name}
                  </Badge>
                ) : (
                  <Button
                    variant="outline"
                    size="sm"
                    iconLeft={<Sparkles />}
                    onClick={() => open(c)}
                    className="self-start"
                  >
                    Name this misconception
                  </Button>
                )}
              </Card>
            </li>
          )
        })}
      </ul>

      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(undefined)}
        title="Name this misconception"
        description="It is saved to your bank as a draft. Only your school sees it."
      >
        <form
          id="name-misconception"
          onSubmit={(e) => void save(e)}
          className="space-y-4 p-4 sm:p-5"
        >
          <Input
            label="Title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            error={error}
          />
          <Textarea
            label="Description"
            hint="What the student is thinking, in plain words."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={4}
          />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setEditing(undefined)}>
              Cancel
            </Button>
            <Button type="submit" loading={busy}>
              Save as draft
            </Button>
          </div>
        </form>
      </Modal>
    </>
  )
}
