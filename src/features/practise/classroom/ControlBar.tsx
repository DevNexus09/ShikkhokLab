import { Mic, SendHorizontal } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { IconButton } from '@/components/ui/IconButton'
import { cn } from '@/lib/cn'
import { fieldClasses } from '@/lib/field'
import { REAL_LESSONS } from '@/services/api'
import type { ClassMove } from '@/types'
import type { ListeningState } from '../useClassroom'

const MOVES: { move: ClassMove; label: string }[] = [
  { move: 'ask-mitu', label: 'Ask Mitu by name' },
  { move: 'model', label: 'Show a concrete model' },
  { move: 'counter', label: 'Give a counter-example' },
  { move: 'explain', label: 'Ask to explain' },
  { move: 'check', label: 'Check the whole class' },
]

export function Waveform({ className }: { className?: string }) {
  return (
    <span aria-hidden="true" className={cn('flex h-6 items-center gap-0.5', className)}>
      {[0, 120, 240, 60, 300, 180, 90].map((d, i) => (
        <span
          key={i}
          className="h-full w-1 origin-center animate-wave rounded-full bg-current"
          style={{ animationDelay: `${d}ms` }}
        />
      ))}
    </span>
  )
}

const MAX_TYPED = 500
const SIMULATED = REAL_LESSONS ? '' : ' (simulated microphone)'

type ControlBarProps = {
  listening: ListeningState | null
  /** The class has not answered the last line yet. */
  thinking: boolean
  /** The lesson cannot go on here. */
  disabled: boolean
  /** Typed lines wait for a lost connection to come back; spoken ones cannot. */
  connected: boolean
  /** Absent when the teacher types. */
  onMic?: () => void
  onSend: (text: string) => void
  onMove: (move: ClassMove) => void
  /** Mobile-only extra (the transcript button). */
  extra?: ReactNode
}

export function ControlBar({
  listening,
  thinking,
  disabled,
  connected,
  onMic,
  onSend,
  onMove,
  extra,
}: ControlBarProps) {
  const [text, setText] = useState('')
  // While a real microphone is open, a typed line would be lost in the middle of a sentence.
  const blocked = disabled || (REAL_LESSONS && !!listening)

  return (
    <div className="shrink-0 border-t border-line bg-white px-3 pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] shadow-lift lg:px-5">
      {listening && (
        <div
          role="status"
          className="mb-2 flex items-center gap-3 rounded-lg bg-danger-50 px-3 py-2 text-danger-700"
        >
          <Waveform />
          <p lang="bn" className="min-w-0 flex-1 truncate text-sm text-ink">
            <span className="sr-only">Listening: </span>
            {listening.heard || 'শুনছি…'}
            <span aria-hidden="true" className="ml-0.5 animate-pulse">
              |
            </span>
          </p>
        </div>
      )}

      {thinking && !listening && (
        <p role="status" className="mb-2 text-sm text-muted-600">
          The class is thinking…
        </p>
      )}

      <div className="flex items-center gap-2">
        {extra}
        <ul
          aria-label="Teaching moves"
          className="-mr-3 flex min-w-0 flex-1 gap-2 overflow-x-auto pr-3 [scrollbar-width:none] lg:mr-0 lg:flex-wrap lg:pr-0"
        >
          {MOVES.map(({ move, label }) => (
            <li key={move} className="shrink-0">
              <button
                type="button"
                onClick={() => onMove(move)}
                disabled={blocked}
                className="min-h-11 rounded-full border border-primary-200 bg-primary-50 px-3.5 text-sm font-semibold whitespace-nowrap text-primary-800 transition-colors hover:bg-primary-100 disabled:opacity-50 sm:min-h-9"
              >
                {label}
              </button>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-2 flex items-center gap-2 md:gap-3">
        {onMic && (
          <button
            type="button"
            onClick={onMic}
            disabled={!connected}
            aria-pressed={!!listening}
            aria-label={
              listening
                ? REAL_LESSONS
                  ? 'Stop and send'
                  : `Listening${SIMULATED}`
                : `Speak${SIMULATED}`
            }
            className={cn(
              'relative flex size-14 shrink-0 items-center justify-center rounded-full text-white shadow-soft transition-colors disabled:opacity-50',
              listening ? 'bg-danger-600' : 'bg-primary-600 hover:bg-primary-700',
            )}
          >
            {listening && (
              <span
                aria-hidden="true"
                className="absolute inset-0 animate-ping rounded-full bg-danger-600/40"
              />
            )}
            {listening ? (
              <Waveform className="h-5" />
            ) : (
              <Mic aria-hidden="true" className="size-6" />
            )}
          </button>
        )}
        <form
          className="flex min-w-0 flex-1 items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            if (!text.trim() || blocked) return
            onSend(text.trim())
            setText('')
          }}
        >
          <label htmlFor="teacher-say" className="sr-only">
            Say something to the class
          </label>
          <input
            id="teacher-say"
            value={text}
            maxLength={MAX_TYPED}
            onChange={(e) => setText(e.target.value)}
            placeholder="Type to the class, e.g. Sabbir, why?"
            autoComplete="off"
            className={cn(fieldClasses, 'min-h-12 min-w-0 flex-1')}
          />
          <IconButton
            type="submit"
            variant="primary"
            size="lg"
            aria-label="Send"
            icon={<SendHorizontal aria-hidden="true" className="size-5" />}
            disabled={!text.trim() || blocked}
            className="rounded-full disabled:opacity-50"
          />
        </form>
      </div>
    </div>
  )
}
