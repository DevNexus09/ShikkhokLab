import { Eyes, Figure } from './Figure'
import { INK, NAVY, type ArtProps } from './palette'

/** The joker: spiky hair with a cowlick, wide grin, tie pulled loose. */
export function Rafi({ raised }: ArtProps) {
  return (
    <Figure
      skin="#b97a4e"
      raised={raised}
      uniform={
        <path
          d="M58 95 L66 94 L68 112 L62 116 L57 111 Z"
          fill={NAVY}
          transform="rotate(12 62 100)"
        />
      }
      face={
        <>
          <path
            d="M46 52 Q51 49 56 52"
            stroke={INK}
            strokeWidth="2"
            fill="none"
            strokeLinecap="round"
          />
          <path
            d="M64 52 Q69 49 74 52"
            stroke={INK}
            strokeWidth="2"
            fill="none"
            strokeLinecap="round"
          />
          <Eyes />
          <path d="M48 67 Q60 80 72 67 Z" fill="#7a2e22" />
          <path d="M50 67.5 Q60 71 70 67.5 L69 69.5 Q60 72.5 51 69.5 Z" fill="#fff" />
        </>
      }
      hair={
        <path
          d="M37 58 C34 38 46 29 60 30 C75 29 87 39 83 58 L80 47 L75 53 L72 42 L66 50 L62 38 L56 49 L51 40 L46 51 L42 44 Z M63 31 L69 20 L70 32 Z"
          fill={INK}
        />
      }
    />
  )
}
