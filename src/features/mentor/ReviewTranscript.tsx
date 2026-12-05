import { Clock } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Card } from '@/components/ui/Card'
import { Switch } from '@/components/ui/Switch'
import { turnDomId } from '@/features/practise/replay/moments'
import { ReplayTimeline } from '@/features/practise/replay/ReplayTimeline'
import { ReplayTranscript } from '@/features/practise/replay/ReplayTranscript'
import type { PracticeSession } from '@/types'
import { CommentBox, PinnedComment } from './CommentBox'
import { keyMomentWindow } from './keyMomentWindow'

type ReviewTranscriptProps = {
  session: PracticeSession
  teacherName: string
  /** Comment text by transcript turn id. */
  pins: Record<string, string>
  onPin: (turnId: string, text: string | null) => void
}

export function ReviewTranscript({ session, teacherName, pins, onPin }: ReviewTranscriptProps) {
  const [keyOnly, setKeyOnly] = useState(true)
  const [editing, setEditing] = useState<string | null>(null)
  const [jumpTo, setJumpTo] = useState<{ id: string } | null>(null)

  const slice = keyOnly ? keyMomentWindow(session.transcript, session.keyMoments) : null
  const turns = slice?.turns ?? session.transcript

  // Runs after a mode switch has rendered the target turn.
  useEffect(() => {
    if (jumpTo)
      document.getElementById(turnDomId(jumpTo.id))?.scrollIntoView({ behavior: 'smooth' })
  }, [jumpTo])

  function jump(turnId: string) {
    if (!turns.some((t) => t.id === turnId)) setKeyOnly(false)
    setJumpTo({ id: turnId })
  }

  const timelinePins = Object.keys(pins).flatMap((turnId) => {
    const turn = session.transcript.find((t) => t.id === turnId)
    return turn ? [{ id: turnId, t: turn.t, turnId }] : []
  })

  return (
    <div className="space-y-4">
      <Card className="p-4 sm:p-5">
        <h2 className="mb-2 text-base font-semibold">Replay timeline</h2>
        <ReplayTimeline
          durationSec={session.durationSec}
          moments={session.keyMoments}
          pins={timelinePins}
          onJump={jump}
        />
      </Card>

      <Card className="p-4 sm:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
          <Switch
            checked={keyOnly}
            onCheckedChange={setKeyOnly}
            label="Key moments only"
            description={
              keyOnly
                ? `${session.keyMoments.length} moments with the turns around them`
                : `Full transcript, ${session.transcript.length} turns`
            }
            className="flex-1"
          />
          {keyOnly && (
            <p className="flex items-center gap-1.5 rounded-full bg-primary-50 px-3 py-1 text-sm font-medium text-primary-800">
              <Clock aria-hidden="true" className="size-4" /> About a 5-minute review
            </p>
          )}
        </div>
        <p className="mb-4 text-sm text-muted-600">
          Tap any line to pin a comment for the teacher.
        </p>
        <ReplayTranscript
          turns={turns}
          moments={session.keyMoments}
          teacherName={teacherName}
          gapsBefore={slice?.gapsBefore}
          onTurnClick={(turn) => setEditing(turn.id)}
          renderAfter={(turn) =>
            editing === turn.id ? (
              <CommentBox
                initial={pins[turn.id] ?? ''}
                onCancel={() => setEditing(null)}
                onRemove={() => {
                  onPin(turn.id, null)
                  setEditing(null)
                }}
                onSave={(text) => {
                  onPin(turn.id, text)
                  setEditing(null)
                }}
              />
            ) : pins[turn.id] ? (
              <PinnedComment text={pins[turn.id]} onEdit={() => setEditing(turn.id)} />
            ) : null
          }
        />
      </Card>
    </div>
  )
}
