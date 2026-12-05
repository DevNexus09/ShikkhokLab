import { MessageSquare } from 'lucide-react'
import { cn } from '@/lib/cn'
import type { KeyMoment } from '@/types'
import { clock } from '../simulation'
import { MOMENT_STYLE } from './moments'

export type TimelinePin = { id: string; t: number; turnId: string }

type ReplayTimelineProps = {
  durationSec: number
  moments: KeyMoment[]
  pins?: TimelinePin[]
  onJump: (turnId: string) => void
}

const at = (t: number, duration: number) => ({ left: `${Math.min(100, (t / duration) * 100)}%` })

export function ReplayTimeline({ durationSec, moments, pins = [], onJump }: ReplayTimelineProps) {
  return (
    <div>
      <div className="relative mx-3 h-16">
        <div
          className="absolute inset-x-0 top-5 h-1.5 rounded-full bg-muted-200"
          aria-hidden="true"
        />
        {moments.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => onJump(m.turnId)}
            aria-label={`${MOMENT_STYLE[m.type].label} at ${clock(m.t)}: ${m.title}`}
            title={m.title}
            style={at(m.t, durationSec)}
            className="group absolute top-0 flex size-11 -translate-x-1/2 items-center justify-center rounded-full"
          >
            <span
              className={cn(
                'size-4 rounded-full ring-2 ring-white transition-transform group-hover:scale-125',
                MOMENT_STYLE[m.type].dot,
              )}
            />
          </button>
        ))}
        {pins.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => onJump(p.turnId)}
            aria-label={`Your comment at ${clock(p.t)}`}
            style={at(p.t, durationSec)}
            className="absolute top-7 flex size-11 -translate-x-1/2 sm:size-9 items-center justify-center text-accent-700 hover:text-accent-900"
          >
            <MessageSquare aria-hidden="true" className="size-4 fill-accent-200" />
          </button>
        ))}
      </div>
      <div className="flex justify-between text-xs text-muted-600 tabular-nums">
        <span>00:00</span>
        <span>{clock(durationSec)}</span>
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-700">
        {Object.values(MOMENT_STYLE).map((s) => (
          <li key={s.label} className="flex items-center gap-1.5">
            <span aria-hidden="true" className={cn('size-2.5 rounded-full', s.dot)} />
            {s.label}
          </li>
        ))}
        {pins.length > 0 && (
          <li className="flex items-center gap-1.5">
            <MessageSquare aria-hidden="true" className="size-3 text-accent-700" /> Your comments
          </li>
        )}
      </ul>
    </div>
  )
}
