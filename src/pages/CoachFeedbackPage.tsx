import { BookOpen, Check, Lock, RotateCcw, Share2 } from 'lucide-react'
import { useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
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
  const date = new Date(session.date).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })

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
        subtitle={
          <>
            {session.title} · {date} · {clock(session.durationSec)} ·{' '}
            {session.mode === 'voice' ? 'Voice' : 'Text'}
            <span className="mt-1 flex items-center gap-1.5 text-sm">
              <Lock aria-hidden="true" className="size-3.5 shrink-0" />
              {shared
                ? 'Shared with your mentor'
                : 'Private. Only you see this unless you share it.'}
            </span>
          </>
        }
        actions={
          <>
            {shared ? (
              <span className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-success-50 px-4 text-[0.95rem] font-semibold text-success-700">
                <Check aria-hidden="true" className="size-4" /> Shared with mentor
              </span>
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

      <ScoreSummary score={session.coachScore} previous={previous?.overall} />

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
        <div className="min-w-0 space-y-6">
          <RubricBreakdown items={session.coachScore.items} onQuote={quote} />
          <ClassOutcomes events={session.knowledgeEvents} />
        </div>
        {/* Sticky on desktop so a tapped rubric quote plays in view. */}
        <section
          aria-label="Lesson replay"
          className="min-w-0 lg:sticky lg:top-20 lg:max-h-[calc(100dvh-6rem)] lg:overflow-y-auto lg:overscroll-contain lg:rounded-xl"
        >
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
        <Skeleton className="h-40" />
        <div className="grid gap-6 lg:grid-cols-2">
          <Skeleton className="h-[32rem]" />
          <Skeleton className="h-[32rem]" />
        </div>
      </div>
    )
  return (
    <Feedback key={id} session={session.data} history={history.data} teacherName={me.data.name} />
  )
}
