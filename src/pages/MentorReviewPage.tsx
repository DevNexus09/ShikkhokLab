import { AlertTriangle, ClipboardCheck } from 'lucide-react'
import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { ButtonLink } from '@/components/ui/ButtonLink'
import { Card } from '@/components/ui/Card'
import { Drawer } from '@/components/ui/Drawer'
import { EmptyState } from '@/components/ui/EmptyState'
import { PageHeader } from '@/components/ui/PageHeader'
import { Skeleton } from '@/components/ui/Skeleton'
import { useToast } from '@/context/useToast'
import { ReviewTranscript } from '@/features/mentor/ReviewTranscript'
import { RubricScorePanel } from '@/features/mentor/RubricScorePanel'
import { useAsync } from '@/lib/useAsync'
import { messageOf } from '@/lib/validate'
import { getSession, getTeachers, submitMentorReview } from '@/services/api'
import type { PracticeSession, RubricScores } from '@/types'

/** A reviewed session starts from the mentor's earlier scores: the coach's, with their adjustments. */
function initialScores(s: PracticeSession): Partial<RubricScores> {
  if (s.mentorStatus !== 'reviewed') return {}
  const scores = Object.fromEntries(s.coachScore.items.map((i) => [i.key, i.score]))
  for (const a of s.mentorScore?.adjustments ?? []) scores[a.key] = a.score
  return scores
}

function initialPins(s: PracticeSession): Record<string, string> {
  return Object.fromEntries(
    s.mentorComments.flatMap((c) => {
      const turn = s.transcript.find((t) => t.t === c.t)
      return turn ? [[turn.id, c.text]] : []
    }),
  )
}

function Review({ session, teacherName }: { session: PracticeSession; teacherName: string }) {
  const { toast } = useToast()
  const [pins, setPins] = useState(() => initialPins(session))
  const [scores, setScores] = useState(() => initialScores(session))
  const [reviewed, setReviewed] = useState(session.mentorStatus === 'reviewed')
  const [submitting, setSubmitting] = useState(false)
  const [sheetOpen, setSheetOpen] = useState(false)

  function pin(turnId: string, text: string | null) {
    setPins((p) => {
      const next = { ...p }
      if (text) next[turnId] = text
      else delete next[turnId]
      return next
    })
  }

  async function submit() {
    setSubmitting(true)
    const pinList = Object.entries(pins).map(([turnId, text]) => ({
      t: session.transcript.find((t) => t.id === turnId)!.t,
      text,
    }))
    try {
      await submitMentorReview(session.id, scores as RubricScores, pinList)
    } catch (e) {
      toast({ title: 'Review not sent', description: messageOf(e), tone: 'error' })
      return
    } finally {
      setSubmitting(false)
    }
    setReviewed(true)
    setSheetOpen(false)
    toast({
      tone: 'success',
      title: 'Review sent',
      description: `${teacherName} will see your scores and ${pinList.length} pinned comments.`,
    })
  }

  const panel = (
    <RubricScorePanel
      items={session.coachScore.items}
      scores={scores}
      onScore={(key, score) => setScores((s) => ({ ...s, [key]: score }))}
      onSubmit={submit}
      submitting={submitting}
      reviewed={reviewed}
    />
  )

  return (
    <div className="space-y-6 pb-20 lg:pb-0">
      <PageHeader
        title={session.title}
        subtitle={`${teacherName} · ${new Date(session.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} · Coach score ${session.coachScore.overall.toFixed(1)} / 5`}
        actions={
          <Badge tone={reviewed ? 'success' : 'accent'} dot>
            {reviewed ? 'Reviewed' : 'New'}
          </Badge>
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <ReviewTranscript session={session} teacherName={teacherName} pins={pins} onPin={pin} />
        <aside aria-label="Your rubric score" className="hidden lg:block">
          <Card className="sticky top-24 p-5">
            <h2 className="mb-3 text-lg font-semibold">Your rubric score</h2>
            {panel}
          </Card>
        </aside>
      </div>

      <div className="fixed inset-x-4 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-20 md:bottom-6 md:left-24 lg:hidden">
        <Button
          size="lg"
          iconLeft={<ClipboardCheck />}
          className="w-full shadow-lift"
          onClick={() => setSheetOpen(true)}
        >
          Score this session
        </Button>
      </div>
      <Drawer open={sheetOpen} onClose={() => setSheetOpen(false)} title="Your rubric score">
        {panel}
      </Drawer>
    </div>
  )
}

export function MentorReviewPage() {
  const { sessionId = '' } = useParams()
  const session = useAsync(() => getSession(sessionId), `session:${sessionId}`)
  const teachers = useAsync(getTeachers, 'teachers')

  if (session.error)
    return (
      <EmptyState
        icon={<AlertTriangle />}
        title="We couldn't find that session"
        description={session.error.message}
        action={<ButtonLink to="/app/mentor">Back to inbox</ButtonLink>}
      />
    )
  if (!session.data || !teachers.data)
    return (
      <div className="space-y-6" role="status" aria-busy="true" aria-label="Loading session">
        <Skeleton className="h-16 w-2/3" />
        <Skeleton className="h-96" />
      </div>
    )
  const teacherName = teachers.data.find((t) => t.id === session.data!.teacherId)?.name ?? 'Teacher'
  return <Review key={sessionId} session={session.data} teacherName={teacherName} />
}
