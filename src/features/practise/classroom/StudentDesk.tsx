import { Check } from 'lucide-react'
import { useState } from 'react'
import { Badge, type BadgeTone } from '@/components/ui/Badge'
import { cn } from '@/lib/cn'
import type { Bilingual, KnowledgeState, Persona } from '@/types'
import { type AvatarState, StudentAvatar } from '../avatars/StudentAvatar'
import { PERSONALITY } from '../simulation'

const TONE: Record<KnowledgeState, BadgeTone> = {
  holds: 'danger',
  wavering: 'warning',
  cleared: 'success',
}

export function KnowledgeChip({ id, state }: { id?: string; state: KnowledgeState }) {
  if (!id) return <Badge>On track</Badge>
  return (
    // key replays the pop-in whenever the state changes
    <Badge
      key={state}
      tone={TONE[state]}
      dot={state !== 'cleared'}
      icon={state === 'cleared' ? <Check aria-hidden="true" /> : undefined}
      className={cn(state !== 'holds' && 'animate-pop-in')}
    >
      {id}: {state}
    </Badge>
  )
}

export function TypingDots({ className }: { className?: string }) {
  return (
    <span className={cn('inline-flex gap-1', className)} aria-hidden="true">
      {[0, 150, 300].map((d) => (
        <span
          key={d}
          className="size-1.5 animate-typing-dot rounded-full bg-current"
          style={{ animationDelay: `${d}ms` }}
        />
      ))}
    </span>
  )
}

type StudentDeskProps = {
  persona: Persona
  misconceptionId?: string
  knowledge: KnowledgeState
  line?: Bilingual
  typing: boolean
  speaking: boolean
  className?: string
}

export function StudentDesk({
  persona,
  misconceptionId,
  knowledge,
  line,
  typing,
  speaking,
  className,
}: StudentDeskProps) {
  const [showEn, setShowEn] = useState(false)
  const avatar: AvatarState = speaking
    ? 'speaking'
    : typing
      ? 'raised-hand'
      : knowledge === 'wavering'
        ? 'confused'
        : knowledge === 'cleared' && misconceptionId
          ? 'got-it'
          : 'idle'

  return (
    <article
      aria-label={`${persona.name.en}, ${PERSONALITY[persona.id]}`}
      className={cn(
        'flex flex-col items-center rounded-xl border bg-white p-2.5 shadow-soft transition-colors',
        speaking ? 'border-accent-400' : 'border-line',
        className,
      )}
    >
      <div className="relative mb-3 flex min-h-[6.5rem] w-full flex-col justify-center rounded-lg border border-line bg-muted-50 px-2.5 py-2 text-sm leading-snug">
        {typing ? (
          <span className="flex items-center gap-2 text-muted-600">
            <TypingDots />
            <span className="sr-only">{persona.name.en} is typing</span>
          </span>
        ) : line ? (
          <div key={line.bn} className="animate-fade-in">
            <p lang="bn" className="text-ink">
              {line.bn}
            </p>
            {showEn && <p className="mt-1 text-xs text-muted-600">{line.en}</p>}
            <button
              type="button"
              aria-pressed={showEn}
              aria-label={`EN: show the English translation of ${persona.name.en}'s line`}
              onClick={() => setShowEn((v) => !v)}
              className={cn(
                'mt-1 ml-auto flex min-h-11 min-w-11 items-center justify-center rounded-md px-1.5 text-xs font-bold tracking-wide sm:min-h-7 sm:min-w-8',
                showEn ? 'bg-primary-600 text-white' : 'text-primary-700 hover:bg-primary-50',
              )}
            >
              EN
            </button>
          </div>
        ) : (
          <p className="text-center text-xs text-muted-500 italic">
            {persona.id === 'mitu' ? 'Quiet until asked by name' : 'Listening…'}
          </p>
        )}
        {/* Bubble tail pointing at the avatar */}
        <span
          aria-hidden="true"
          className="absolute -bottom-1.5 left-1/2 size-3 -translate-x-1/2 rotate-45 border-r border-b border-line bg-muted-50"
        />
      </div>

      <StudentAvatar persona={persona.id} state={avatar} className="size-14 lg:size-16" />
      <p className="mt-1 font-display font-semibold">{persona.name.en}</p>
      <p className="mb-2 text-xs text-muted-600">{PERSONALITY[persona.id]}</p>
      <KnowledgeChip id={misconceptionId} state={knowledge} />
      <span aria-hidden="true" className="mt-3 h-1.5 w-full rounded-full bg-[#c89b6d]" />
    </article>
  )
}
