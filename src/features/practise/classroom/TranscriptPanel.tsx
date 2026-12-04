import { Clapperboard } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { cn } from '@/lib/cn'
import type { Persona, PersonaId, TranscriptTurn } from '@/types'
import { StudentAvatar } from '../avatars/StudentAvatar'
import { clock } from '../simulation'
import type { DirectorNote } from '../useClassroom'
import { TypingDots } from './StudentDesk'

type TranscriptPanelProps = {
  turns: TranscriptTurn[]
  notes: DirectorNote[]
  personas: Persona[]
  typing: PersonaId | null
  /** Inside the drawer the drawer itself scrolls. */
  embedded?: boolean
}

export function TranscriptPanel({
  turns,
  notes,
  personas,
  typing,
  embedded,
}: TranscriptPanelProps) {
  const end = useRef<HTMLLIElement>(null)
  const notesEnd = useRef<HTMLLIElement>(null)
  const nameOf = (id: PersonaId) => personas.find((p) => p.id === id)?.name.en ?? id

  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end', behavior: 'smooth' })
  }, [turns.length, typing])
  useEffect(() => {
    notesEnd.current?.scrollIntoView({ block: 'nearest' })
  }, [notes.length])

  return (
    <div className={cn('flex min-h-0 flex-col', !embedded && 'h-full')}>
      {!embedded && (
        <h2 className="border-b border-line px-4 py-3 text-base font-semibold">
          Transcript <span className="text-muted-600">({turns.length})</span>
        </h2>
      )}
      <ol
        aria-label="Lesson transcript"
        className={cn('space-y-3', !embedded && 'min-h-0 flex-1 overflow-y-auto p-4')}
      >
        {turns.length === 0 && (
          <li className="py-6 text-center text-sm text-muted-600">
            Say something to start the lesson. Tap the mic, type, or pick a teaching move.
          </li>
        )}
        {turns.map((turn) => {
          const student = turn.speaker === 'teacher' ? null : turn.speaker
          const teacher = !student
          return (
            <li key={turn.id} className={cn('flex gap-2', teacher && 'flex-row-reverse')}>
              {student && <StudentAvatar persona={student} className="size-8 shrink-0" />}
              <div className={cn('max-w-[85%] min-w-0', teacher && 'text-right')}>
                <p className="text-xs text-muted-600">
                  <span className="font-semibold text-ink">
                    {student ? nameOf(student) : 'You'}
                  </span>{' '}
                  · <time>{clock(turn.t)}</time>
                </p>
                <div
                  className={cn(
                    'mt-0.5 inline-block rounded-2xl px-3 py-2 text-left text-sm',
                    teacher
                      ? 'rounded-tr-sm bg-primary-600 text-white'
                      : 'rounded-tl-sm bg-muted-100 text-ink',
                  )}
                >
                  <p lang="bn">{turn.bn}</p>
                  {turn.en !== turn.bn && (
                    <p
                      className={cn('mt-0.5 text-xs', teacher ? 'text-white/85' : 'text-muted-600')}
                    >
                      {turn.en}
                    </p>
                  )}
                </div>
              </div>
            </li>
          )
        })}
        {typing && (
          <li className="flex items-center gap-2 text-sm text-muted-600">
            <StudentAvatar persona={typing} state="raised-hand" className="size-8" />
            <TypingDots />
            <span>{nameOf(typing)} is typing…</span>
          </li>
        )}
        <li ref={end} aria-hidden="true" />
      </ol>

      <section
        aria-labelledby="director-title"
        className={cn(
          'border-t border-line bg-muted-50 px-4 py-3',
          embedded && '-mx-4 mt-4 sm:-mx-5',
        )}
      >
        <h3
          id="director-title"
          className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-muted-700 uppercase"
        >
          <Clapperboard aria-hidden="true" className="size-3.5" /> Director
        </h3>
        <ul className="mt-1.5 max-h-28 space-y-1 overflow-y-auto text-xs text-muted-600">
          {notes.length === 0 && <li>Watching the class…</li>}
          {notes.map((n, i) => (
            <li key={i}>
              <time className="mr-1.5 tabular-nums">{clock(n.t)}</time>
              {n.text}
            </li>
          ))}
          <li ref={notesEnd} aria-hidden="true" />
        </ul>
      </section>
    </div>
  )
}
