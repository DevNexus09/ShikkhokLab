import { Eyes, Figure } from './Figure'
import { GREEN, INK, type ArtProps } from './palette'

/** The stubborn one: neat side parting, round glasses, brows pulled down, firm mouth. */
export function Sabbir({ raised }: ArtProps) {
  return (
    <Figure
      skin="#a86b43"
      raised={raised}
      uniform={<path d="M57 95 L63 95 L65 114 L60 118 L55 114 Z" fill={GREEN} />}
      face={
        <>
          <path d="M45 50 L56 53" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
          <path d="M75 50 L64 53" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
          <Eyes />
          <g fill="none" stroke="#3a3a3a" strokeWidth="1.8">
            <circle cx="51" cy="59" r="6.5" />
            <circle cx="69" cy="59" r="6.5" />
            <path d="M57.5 58 Q60 56.5 62.5 58" />
            <path d="M44.5 58 L39 56" />
            <path d="M75.5 58 L81 56" />
          </g>
          <path
            d="M53 71 Q60 69 67 71"
            stroke="#7a2e22"
            strokeWidth="2.2"
            fill="none"
            strokeLinecap="round"
          />
        </>
      }
      hair={
        <path
          d="M37 58 C34 37 47 29 61 30 C76 30 87 40 83 58 C82 50 79 45 74 42 C64 44 52 42 46 37 C42 42 39 49 37 58 Z"
          fill={INK}
        />
      }
    />
  )
}
