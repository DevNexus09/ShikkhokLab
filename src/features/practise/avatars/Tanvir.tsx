import { Eyes, Figure } from './Figure'
import { INK, NAVY, type ArtProps } from './palette'

/** The distracted one: shaggy fringe, sleepy half-lidded eyes glancing away, lopsided mouth. */
export function Tanvir({ raised }: ArtProps) {
  const skin = '#c68b59'
  return (
    <Figure
      skin={skin}
      raised={raised}
      uniform={<path d="M57 95 L63 95 L65 114 L60 118 L55 114 Z" fill={NAVY} />}
      face={
        <>
          <Eyes look={3} y={61} />
          {/* Heavy lids */}
          <path
            d="M46 58 Q51 56 56.5 58 L56.5 60 Q51 58.5 46 60 Z"
            fill={skin}
            stroke={INK}
            strokeWidth="1.2"
          />
          <path
            d="M63.5 58 Q69 56 74 58 L74 60 Q69 58.5 63.5 60 Z"
            fill={skin}
            stroke={INK}
            strokeWidth="1.2"
          />
          <path
            d="M55 71 Q61 73 66 69.5"
            stroke="#7a2e22"
            strokeWidth="2"
            fill="none"
            strokeLinecap="round"
          />
        </>
      }
      hair={
        <path
          d="M36 60 C32 36 46 27 61 28 C78 28 89 40 84 60 L81 50 C78 54 75 50 73 46 C70 52 66 50 64 45 C61 51 56 50 54 45 C51 52 46 50 45 46 C42 50 39 52 36 60 Z M58 28 C56 22 60 19 64 21 C61 22 60 25 62 28 Z"
          fill={INK}
        />
      }
    />
  )
}
