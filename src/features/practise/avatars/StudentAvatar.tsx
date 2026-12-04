import { useId, type ComponentType } from 'react'
import { cn } from '@/lib/cn'
import type { PersonaId } from '@/types'
import { Mitu } from './Mitu'
import { Nusrat } from './Nusrat'
import type { ArtProps } from './palette'
import { Rafi } from './Rafi'
import { Sabbir } from './Sabbir'
import { Tanvir } from './Tanvir'

export type AvatarState = 'idle' | 'speaking' | 'raised-hand' | 'confused' | 'got-it'

const ART: Record<PersonaId, { Art: ComponentType<ArtProps>; name: string; bg: string }> = {
  rafi: { Art: Rafi, name: 'Rafi', bg: '#fde9b8' },
  mitu: { Art: Mitu, name: 'Mitu', bg: '#d6e6f7' },
  sabbir: { Art: Sabbir, name: 'Sabbir', bg: '#f6d7d2' },
  nusrat: { Art: Nusrat, name: 'Nusrat', bg: '#d3eadc' },
  tanvir: { Art: Tanvir, name: 'Tanvir', bg: '#e6e2da' },
}

const STATE_TEXT: Record<AvatarState, string> = {
  idle: 'listening',
  speaking: 'speaking',
  'raised-hand': 'hand raised',
  confused: 'confused',
  'got-it': 'got it',
}

type StudentAvatarProps = { persona: PersonaId; state?: AvatarState; className?: string }

/** Original flat-style illustrated student. Motion is disabled by prefers-reduced-motion. */
export function StudentAvatar({ persona, state = 'idle', className }: StudentAvatarProps) {
  const clip = useId()
  const { Art, name, bg } = ART[persona]
  const speaking = state === 'speaking'

  return (
    <svg
      viewBox="-4 -4 128 128"
      role="img"
      aria-label={`${name}, ${STATE_TEXT[state]}`}
      className={cn('size-16 overflow-visible', className)}
    >
      <defs>
        <clipPath id={clip}>
          <circle cx="60" cy="60" r="56" />
          {/* Let a raised hand poke out of the circle */}
          <rect x="88" y="16" width="26" height="60" rx="10" />
        </clipPath>
      </defs>
      {speaking && (
        <circle
          cx="60"
          cy="60"
          r="60"
          fill="none"
          stroke="var(--color-accent-400)"
          strokeWidth="5"
          className="animate-glow-pulse"
        />
      )}
      <circle cx="60" cy="60" r="56" fill={bg} />
      <g
        clipPath={`url(#${clip})`}
        className={cn(speaking && 'animate-avatar-bounce')}
        style={{ transformBox: 'fill-box' }}
      >
        <Art raised={state === 'raised-hand'} />
      </g>

      {state === 'confused' && (
        <g className="animate-pop-in" style={{ transformOrigin: '98px 18px' }}>
          <path
            d="M84 4 h28 a8 8 0 0 1 8 8 v14 a8 8 0 0 1 -8 8 h-14 l-8 7 v-7 h-6 a8 8 0 0 1 -8 -8 v-14 a8 8 0 0 1 8 -8 Z"
            fill="#fff"
            stroke="#c9c3b6"
            strokeWidth="1.5"
          />
          <text
            x="98"
            y="27"
            textAnchor="middle"
            fontSize="20"
            fontWeight="800"
            fill="var(--color-danger-600)"
            fontFamily="var(--font-display)"
          >
            ?
          </text>
        </g>
      )}

      {state === 'got-it' && (
        <g className="animate-pop-in" style={{ transformOrigin: '100px 100px' }}>
          <circle
            cx="100"
            cy="100"
            r="14"
            fill="var(--color-success-600)"
            stroke="#fff"
            strokeWidth="3"
          />
          <path
            d="M93 100 l5 5 l9 -10"
            fill="none"
            stroke="#fff"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M112 76 l2 5 l5 2 l-5 2 l-2 5 l-2 -5 l-5 -2 l5 -2 Z"
            fill="var(--color-accent-400)"
          />
        </g>
      )}
    </svg>
  )
}
