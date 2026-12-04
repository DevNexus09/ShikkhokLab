import type { ReactNode } from 'react'
import { INK, SHIRT } from './palette'

type FigureProps = {
  skin: string
  /** Shirt or kameez colour. */
  shirt?: string
  /** Tie, straps or collar trim drawn over the shirt. */
  uniform?: ReactNode
  /** Drawn behind the head (long hair, hijab drape). */
  back?: ReactNode
  hair: ReactNode
  face: ReactNode
  raised: boolean
}

/**
 * Shared bust for every student: shoulders, neck, head and ears in a 120 × 120 box.
 * Characters supply only what makes them distinct.
 */
export function Figure({ skin, shirt = SHIRT, uniform, back, hair, face, raised }: FigureProps) {
  return (
    <g>
      {back}
      <path d="M18 122 C20 100 38 90 60 90 C82 90 100 100 102 122 Z" fill={shirt} />
      <path d="M18 122 C20 100 38 90 60 90 C82 90 100 100 102 122" fill="none" stroke="#d8d3c8" />
      <rect x="53" y="76" width="14" height="16" rx="5" fill={skin} />
      <path d="M50 90 L60 100 L70 90" fill="none" stroke="#d8d3c8" strokeWidth="2" />
      {uniform}
      {raised && (
        <g>
          <path d="M90 104 L100 50" stroke={shirt} strokeWidth="13" strokeLinecap="round" />
          <path
            d="M90 104 L100 50"
            stroke="#d8d3c8"
            strokeWidth="13"
            strokeLinecap="round"
            strokeOpacity="0.35"
          />
          <rect x="93" y="28" width="15" height="21" rx="7" fill={skin} />
          <rect x="93" y="24" width="4" height="10" rx="2" fill={skin} />
        </g>
      )}
      <ellipse cx="38" cy="60" rx="5" ry="6.5" fill={skin} />
      <ellipse cx="82" cy="60" rx="5" ry="6.5" fill={skin} />
      <ellipse cx="60" cy="57" rx="22" ry="24" fill={skin} />
      <circle cx="47" cy="67" r="4" fill="#e7836f" opacity="0.28" />
      <circle cx="73" cy="67" r="4" fill="#e7836f" opacity="0.28" />
      {face}
      {hair}
    </g>
  )
}

/** Two dot eyes with a white catch-light; `look` shifts the pupils sideways. */
export function Eyes({ look = 0, y = 59 }: { look?: number; y?: number }) {
  return (
    <g fill={INK}>
      <circle cx={51 + look} cy={y} r="2.8" />
      <circle cx={69 + look} cy={y} r="2.8" />
      <circle cx={52 + look} cy={y - 1} r="0.9" fill="#fff" />
      <circle cx={70 + look} cy={y - 1} r="0.9" fill="#fff" />
    </g>
  )
}
