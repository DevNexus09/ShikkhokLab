import { BookOpen, RotateCcw, Share2 } from 'lucide-react'
import { useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { ButtonLink } from '@/components/ui/ButtonLink'
import { ErrorState } from '@/components/ui/ErrorState'
import { PageHeader } from '@/components/ui/PageHeader'
import { Skeleton } from '@/components/ui/Skeleton'
import { useToast } from '@/context/useToast'
import { ReviewTranscript } from '@/features/mentor/ReviewTranscript'
import { ClassOutcomes } from '@/features/practise/feedback/ClassOutcomes'
import { RubricBreakdown } from '@/features/practise/feedback/RubricBreakdown'
import { ScoreSummary } from '@/features/practise/feedback/ScoreSummary'
import { clock } from '@/features/practise/simulation'
import { useAsync } from '@/lib/useAsync'
import {
  getCurrentTeacher,
  getSession,
  getSessions,
  shareSessionWithMentor,
} from '@/services/mockApi'
import type { PracticeSession, SessionSummary } from '@/types'

type FeedbackProps = { session: PracticeSession; history: SessionSummary[]; teacherName: string }

function Feedback({ session, history, teacherName }: FeedbackProps) {
  const { toast } = useToast()
  const jump = useRef<(turnId: string) => void>(null)
  const [shared, setShared] = useState(session.mentorStatus !== 'not-shared')
  const [sharing, setSharing] = useState(false)
  const previous = history.find((s) => s.id !== session.id && s.date < session.date)

  function quote(t: number) {
    const turn = session.transcript.find((x) => x.t === t)
    if (turn) jump.current?.(turn.id)
  }

  async function share() {
    setSharing(true)
    await shareSessionWithMentor(session.id)
    setSharing(false)
    setShared(true)
    toast({
      tone: 'success',
      title: 'Shared with your mentor',
      description: 'They will see the replay and the coach scores.',
    })
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Coach feedback"
        subtitle={`${session.title} · ${new Date(session.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })} · ${clock(session.durationSec)} · ${session.mode === 'voice' ? 'Voice' : 'Text'}`}
        actions={
          <>
            {shared ? (
              <Badge tone="accent" icon={<Share2 />}>
                Shared with mentor
              </Badge>
            ) : (
              <Button variant="outline" iconLeft={<Share2 />} loading={sharing} onClick={share}>
                Share with mentor
              </Button>
            )}
            <ButtonLink to="/app/practise" variant="outline">
              <RotateCcw aria-hidden="true" /> Practise again
            </ButtonLink>
            <ButtonLink to={`/app/reteach/${session.basedOnTestId}`}>
              <BookOpen aria-hidden="true" /> Reteach pack
            </ButtonLink>
          </>
        }
      />

      <p className="rounded-lg border border-info-100 bg-info-50 px-4 py-3 text-sm text-info-700">
        Practice is private. Only you see this unless you share it.
      </p>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="min-w-0 space-y-6 lg:col-start-2 lg:row-start-1">
          <ScoreSummary score={session.coachScore} previous={previous?.overall} />
          <RubricBreakdown items={session.coachScore.items} onQuote={quote} />
          <ClassOutcomes events={session.knowledgeEvents} />
        </div>
        <section aria-label="Lesson replay" className="min-w-0 lg:col-start-1 lg:row-start-1">
          <ReviewTranscript session={session} teacherName={teacherName} jumpRef={jump} />
        </section>
      </div>
    </div>
  )
}

export function CoachFeedbackPage() {
  const { id = '' } = useParams()
  const session = useAsync(() => getSession(id), `session:${id}`)
  const history = useAsync(getSessions, 'sessions')
  const me = useAsync(getCurrentTeacher, 'current-teacher')

  const error = session.error ?? history.error ?? me.error
  if (error)
    return (
      <ErrorState
        title="Could not load this feedback"
        error={error}
        onRetry={() => [session, history, me].forEach((q) => q.reload())}
      />
    )
  if (!session.data || !history.data || !me.data)
    return (
      <div className="space-y-6" aria-busy="true" aria-label="Loading feedback">
        <Skeleton className="h-16 w-2/3" />
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_24rem]">
          <Skeleton className="h-[32rem]" />
          <Skeleton className="h-[32rem]" />
        </div>
      </div>
    )
  return (
    <Feedback key={id} session={session.data} history={history.data} teacherName={me.data.name} />
  )
}
