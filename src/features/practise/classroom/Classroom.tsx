import { ScrollText } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { Drawer } from '@/components/ui/Drawer'
import { Modal } from '@/components/ui/Modal'
import { useRole } from '@/context/useRole'
import { useToast } from '@/context/useToast'
import { endLesson, REAL_LESSONS } from '@/services/api'
import type { ClassMove, Lesson, Persona, SimScript, TeacherLine } from '@/types'
import { fillName } from '../simulation'
import { useClassroom } from '../useClassroom'
import { Chalkboard } from './Chalkboard'
import { CoachReviewing } from './CoachReviewing'
import { ConnectionBanner } from './ConnectionBanner'
import { ControlBar } from './ControlBar'
import { DeskRow } from './DeskRow'
import { SessionTopBar } from './SessionTopBar'
import { TranscriptPanel } from './TranscriptPanel'

type ClassroomProps = {
  personas: Persona[]
  script: SimScript
  topic: string
  lesson: Lesson
  /** False when the teacher types, and no microphone is offered. */
  microphone: boolean
}

export function Classroom({ personas, script, topic, lesson, microphone }: ClassroomProps) {
  const navigate = useNavigate()
  const { toast } = useToast()
  const { account } = useRole()
  const room = useClassroom({ lesson, script })
  const [drawing, setDrawing] = useState(false)
  const [transcriptOpen, setTranscriptOpen] = useState(false)
  const [confirmEnd, setConfirmEnd] = useState(false)
  const [reviewing, setReviewing] = useState(false)

  // Open the fraction bars whenever a model is shown, including by the autopilot.
  const [seenLine, setSeenLine] = useState<TeacherLine>()
  if (room.lastLine !== seenLine) {
    setSeenLine(room.lastLine)
    if (room.lastLine?.move === 'model') setDrawing(true)
  }
  const ids = [...new Set(Object.values(lesson.seats))]
  const saidSomething = room.turns.some((t) => t.speaker === 'teacher')

  const say = room.send
  const move = (m: ClassMove) => {
    const target = room.knowledge.sabbir === 'cleared' ? 'nusrat' : 'sabbir'
    const who = personas.find((p) => p.id === target)?.name
    const line = script.moves[m]
    say({
      move: m,
      bn: fillName(line.bn, who?.bn ?? ''),
      en: fillName(line.en, who?.en ?? ''),
    })
  }
  const end = async () => {
    setConfirmEnd(false)
    if (REAL_LESSONS && !saidSomething) return navigate('/app/practise')
    setReviewing(true)
    try {
      const sessionId = await endLesson(lesson.id, room.getRun())
      navigate(`/app/practise/feedback/${sessionId}`, { replace: true })
    } catch (error) {
      setReviewing(false)
      toast({
        tone: 'error',
        title: 'The lesson could not be ended',
        description: error instanceof Error ? error.message : undefined,
      })
    }
  }

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-surface">
      <div className="on-dark">
        <SessionTopBar
          topic={topic}
          misconceptionIds={ids}
          elapsed={room.elapsed}
          mode={microphone ? 'voice' : 'text'}
          autopilot={room.autopilot}
          onAutopilot={account?.isDemo ? room.setAutopilot : undefined}
          transcriptCount={room.turns.length}
          onOpenTranscript={() => setTranscriptOpen(true)}
          onEnd={() => setConfirmEnd(true)}
        />
      </div>
      <ConnectionBanner connection={room.connection} started={room.turns.length > 0} />

      <div className="flex min-h-0 flex-1">
        <main id="main" tabIndex={-1} className="min-w-0 flex-1 overflow-y-auto outline-none">
          <div className="on-dark bg-chalk px-3 pt-1 pb-4 lg:px-6 lg:pb-6">
            <Chalkboard
              keyPoint={room.lastLine}
              drawing={drawing}
              onToggleDrawing={() => setDrawing((d) => !d)}
              onShowModel={() => say(script.moves.model)}
            />
          </div>
          <div className="px-3 py-4 lg:px-6">
            <DeskRow
              personas={personas}
              seats={lesson.seats}
              knowledge={room.knowledge}
              bubbles={room.bubbles}
              typing={room.typing}
              speaking={room.speaking}
            />
          </div>
        </main>

        <aside
          aria-label="Transcript"
          className="hidden w-[360px] shrink-0 border-l border-line bg-white lg:block"
        >
          <TranscriptPanel
            turns={room.turns}
            notes={room.notes}
            personas={personas}
            typing={room.typing}
          />
        </aside>
      </div>

      <ControlBar
        listening={room.listening}
        thinking={room.thinking}
        disabled={room.connection.state === 'closed'}
        connected={room.connection.state === 'open'}
        onMic={microphone ? room.toggleMic : undefined}
        onSend={(text) => say({ bn: text, en: text })}
        onMove={move}
        extra={
          <Button
            variant="outline"
            size="sm"
            iconLeft={<ScrollText />}
            onClick={() => setTranscriptOpen(true)}
            className="shrink-0 md:hidden"
          >
            Transcript ({room.turns.length})
          </Button>
        }
      />

      <Drawer
        open={transcriptOpen}
        onClose={() => setTranscriptOpen(false)}
        title={`Transcript (${room.turns.length})`}
      >
        <TranscriptPanel
          embedded
          turns={room.turns}
          notes={room.notes}
          personas={personas}
          typing={room.typing}
        />
      </Drawer>

      <Modal
        open={confirmEnd}
        onClose={() => setConfirmEnd(false)}
        title="End this lesson?"
        description={
          REAL_LESSONS && !saidSomething
            ? 'You have not said anything yet, so there is nothing for the coach to score.'
            : 'The coach will score your lesson against the rubric, quoting what was said.'
        }
        footer={
          <>
            <Button variant="outline" onClick={() => setConfirmEnd(false)}>
              Keep teaching
            </Button>
            <Button variant="danger" loading={room.thinking} onClick={() => void end()}>
              {REAL_LESSONS && !saidSomething ? 'Leave' : 'End and get feedback'}
            </Button>
          </>
        }
      >
        <p className="text-sm text-muted-700">
          You taught for {Math.floor(room.elapsed / 60)} min {room.elapsed % 60} s and said{' '}
          {room.turns.filter((t) => t.speaker === 'teacher').length} things to the class.{' '}
          {REAL_LESSONS
            ? 'What was said is saved as text. Only you see it, unless you share it.'
            : 'Nothing leaves this device.'}
        </p>
      </Modal>

      {reviewing && <CoachReviewing />}
    </div>
  )
}
