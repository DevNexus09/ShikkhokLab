import { Fragment, type ReactNode } from 'react'
import { cn } from '@/lib/cn'
import type { KeyMoment, TranscriptTurn } from '@/types'
import { StudentAvatar } from '../avatars/StudentAvatar'
import { clock } from '../simulation'
import { MOMENT_STYLE, turnDomId } from './moments'

type ReplayTranscriptProps = {
  turns: TranscriptTurn[]
  moments: KeyMoment[]
  teacherName: string
  /** Turn ids that follow skipped turns; a "skipped" divider is drawn above them. */
  gapsBefore?: Set<string>
  /** Makes each turn clickable, e.g. to pin a comment. */
  onTurnClick?: (turn: TranscriptTurn) => void
  /** Content shown under a turn, e.g. a comment box. */
  renderAfter?: (turn: TranscriptTurn) => ReactNode
}

const speakerName = (speaker: string) => speaker[0].toUpperCase() + speaker.slice(1)

export function ReplayTranscript({
  turns,
  moments,
  teacherName,
  gapsBefore,
  onTurnClick,
  renderAfter,
}: ReplayTranscriptProps) {
  return (
    <ol aria-label="Lesson transcript" className="space-y-4">
      {turns.map((turn) => {
        const teacher = turn.speaker === 'teacher'
        const moment = moments.find((m) => m.turnId === turn.id)
        const bubble = (
          <>
            <span className="block text-xs text-muted-600">
              <span className="font-semibold text-ink">
                {teacher ? teacherName : speakerName(turn.speaker)}
              </span>{' '}
              · <time>{clock(turn.t)}</time>
            </span>
            <span
              className={cn(
                'mt-0.5 inline-block rounded-2xl px-3 py-2 text-left text-sm',
                teacher ? 'rounded-tr-sm bg-primary-600 text-white' : 'rounded-tl-sm bg-muted-100',
              )}
            >
              <span lang="bn" className="block">
                {turn.bn}
              </span>
              <span
                className={cn('mt-0.5 block text-xs', teacher ? 'text-white/85' : 'text-muted-600')}
              >
                {turn.en}
              </span>
            </span>
          </>
        )
        return (
          <Fragment key={turn.id}>
            {gapsBefore?.has(turn.id) && (
              <li aria-hidden="true" className="flex items-center gap-3 text-xs text-muted-500">
                <span className="h-px flex-1 border-t border-dashed border-line-strong" /> skipped
                <span className="h-px flex-1 border-t border-dashed border-line-strong" />
              </li>
            )}
            <li id={turnDomId(turn.id)} className="scroll-mt-28">
              {moment && (
                <p className="mb-1.5 flex items-center gap-2 text-xs font-semibold text-muted-700">
                  <span
                    aria-hidden="true"
                    className={cn('size-2.5 rounded-full', MOMENT_STYLE[moment.type].dot)}
                  />
                  {MOMENT_STYLE[moment.type].label}: {moment.title}
                </p>
              )}
              <div className={cn('flex gap-2', teacher && 'flex-row-reverse')}>
                {turn.speaker !== 'teacher' && (
                  <StudentAvatar persona={turn.speaker} className="size-8 shrink-0" />
                )}
                {onTurnClick ? (
                  <button
                    type="button"
                    onClick={() => onTurnClick(turn)}
                    className={cn(
                      'max-w-[85%] min-w-0 rounded-2xl p-1 hover:bg-accent-50',
                      teacher && 'text-right',
                    )}
                  >
                    <span className="sr-only">Pin a comment on: </span>
                    {bubble}
                  </button>
                ) : (
                  <div className={cn('max-w-[85%] min-w-0', teacher && 'text-right')}>{bubble}</div>
                )}
              </div>
              {renderAfter?.(turn)}
            </li>
          </Fragment>
        )
      })}
    </ol>
  )
}
