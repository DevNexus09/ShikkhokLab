import { Eyes, Figure } from './Figure'
import { INK, NAVY, type ArtProps } from './palette'

/** The diligent one: high bun with a ribbon, pencil behind her ear, navy pinafore straps. */
export function Nusrat({ raised }: ArtProps) {
  return (
    <Figure
      skin="#d19a6a"
      raised={raised}
      uniform={
        <g fill={NAVY}>
          <path d="M36 96 L44 93 L48 122 L39 122 Z" />
          <path d="M84 96 L76 93 L72 122 L81 122 Z" />
        </g>
      }
      face={
        <>
          <path
            d="M46 52 Q51 50 56 52"
            stroke={INK}
            strokeWidth="1.8"
            fill="none"
            strokeLinecap="round"
          />
          <path
            d="M64 52 Q69 50 74 52"
            stroke={INK}
            strokeWidth="1.8"
            fill="none"
            strokeLinecap="round"
          />
          <Eyes />
          <path
            d="M52 69 Q60 75 68 69"
            stroke="#7a2e22"
            strokeWidth="2.2"
            fill="none"
            strokeLinecap="round"
          />
        </>
      }
      hair={
        <>
          <circle cx="60" cy="25" r="10" fill={INK} />
          <path
            d="M51 30 Q60 35 69 30"
            stroke={NAVY}
            strokeWidth="3.5"
            fill="none"
            strokeLinecap="round"
          />
          <path
            d="M37 62 C33 40 45 31 60 31 C75 31 87 40 83 62 C80 52 76 46 70 44 C62 47 52 47 46 43 C41 47 38 54 37 62 Z"
            fill={INK}
          />
          {/* Pencil tucked behind the right ear */}
          <g transform="rotate(-35 86 56)">
            <rect x="80" y="53" width="20" height="4.5" rx="1" fill="#f2b632" />
            <path d="M100 53 L105 55.25 L100 57.5 Z" fill="#e9cfa5" />
            <rect x="78" y="53" width="3" height="4.5" fill="#e88a8a" />
          </g>
        </>
      }
    />
  )
}
