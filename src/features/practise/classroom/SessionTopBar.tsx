import { Bot, Keyboard, Mic, ScrollText } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { cn } from '@/lib/cn'
import { REAL_LESSONS } from '@/services/api'
import { clock } from '../simulation'

const VOICE_MODE = REAL_LESSONS ? 'Voice mode' : 'Voice mode (simulated microphone)'

type SessionTopBarProps = {
  topic: string
  misconceptionIds: string[]
  elapsed: number
  mode: 'voice' | 'text'
  autopilot: boolean
  /** Only the demo school has the autopilot. */
  onAutopilot?: (on: boolean) => void
  transcriptCount: number
  onOpenTranscript: () => void
  onEnd: () => void
}

export function SessionTopBar({
  topic,
  misconceptionIds,
  elapsed,
  mode,
  autopilot,
  onAutopilot,
  transcriptCount,
  onOpenTranscript,
  onEnd,
}: SessionTopBarProps) {
  const ModeIcon = mode === 'voice' ? Mic : Keyboard
  return (
    <header className="flex items-center gap-2 bg-chalk px-3 py-2 text-chalk-text md:gap-3 lg:px-6">
      <div className="min-w-0 flex-1">
        <h1 className="truncate text-base font-semibold md:text-lg">{topic}</h1>
        <p className="hidden truncate text-xs text-chalk-text/75 sm:block">
          Practising {misconceptionIds.join(', ')} with 5 simulated students
        </p>
      </div>

      <p
        className="flex items-center gap-1.5 rounded-md bg-black/20 px-2 py-1 font-mono text-sm tabular-nums"
        aria-label={`Lesson time ${clock(elapsed)}`}
      >
        <span aria-hidden="true" className="size-2 animate-pulse rounded-full bg-danger-500" />
        {clock(elapsed)}
      </p>

      <p
        className="flex items-center gap-1 rounded-md bg-black/20 px-2 py-1 text-xs font-semibold"
        title={mode === 'voice' ? VOICE_MODE : 'Text mode'}
      >
        <ModeIcon aria-hidden="true" className="size-3.5" />
        <span className="sr-only md:not-sr-only">{mode === 'voice' ? 'Voice' : 'Text'}</span>
        <span className="sr-only">mode</span>
      </p>

      {onAutopilot && (
        <button
          type="button"
          aria-pressed={autopilot}
          onClick={() => onAutopilot(!autopilot)}
          title="Plays a scripted 90-second lesson for demos"
          className={cn(
            'flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-md px-2 text-xs font-semibold transition-colors sm:min-h-9',
            autopilot ? 'bg-accent-400 text-ink' : 'bg-black/20 hover:bg-black/30',
          )}
        >
          <Bot aria-hidden="true" className="size-4" />
          <span className="sr-only md:not-sr-only">Demo autopilot</span>
          <span className="sr-only">{autopilot ? 'on' : 'off'}</span>
        </button>
      )}

      <button
        type="button"
        onClick={onOpenTranscript}
        className="hidden min-h-11 items-center gap-1.5 rounded-md bg-black/20 px-2.5 text-xs font-semibold hover:bg-black/30 sm:min-h-9 md:flex lg:hidden"
      >
        <ScrollText aria-hidden="true" className="size-4" />
        Transcript ({transcriptCount})
      </button>

      <Button variant="danger" size="sm" onClick={onEnd}>
        End <span className="sr-only sm:not-sr-only">lesson</span>
      </Button>
    </header>
  )
}
