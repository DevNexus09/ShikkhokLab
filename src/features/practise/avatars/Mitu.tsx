import { Eyes, Figure } from './Figure'
import { GREEN, INK, type ArtProps } from './palette'

const SCARF = '#f6f4ee'

/** The quiet one: white school hijab, green kameez, eyes lowered, a small shy smile. */
export function Mitu({ raised }: ArtProps) {
  return (
    <Figure
      skin="#c98f5f"
      shirt={GREEN}
      raised={raised}
      back={
        <path d="M30 62 C26 96 40 106 60 106 C80 106 94 96 90 62 Z" fill={SCARF} stroke="#ddd8cc" />
      }
      face={
        <>
          <Eyes y={61} />
          <path
            d="M47 55 Q51 54 55 55.5"
            stroke={INK}
            strokeWidth="1.6"
            fill="none"
            strokeLinecap="round"
          />
          <path
            d="M65 55.5 Q69 54 73 55"
            stroke={INK}
            strokeWidth="1.6"
            fill="none"
            strokeLinecap="round"
          />
          <path
            d="M55 70 Q60 73 65 70"
            stroke="#7a2e22"
            strokeWidth="2"
            fill="none"
            strokeLinecap="round"
          />
        </>
      }
      hair={
        // Hijab front: frames the face, covers hair and ears.
        <path
          d="M60 26 C40 26 31 42 32 62 C33 74 38 84 46 88 C40 78 38 66 40 54 C43 42 51 38 60 38 C69 38 77 42 80 54 C82 66 80 78 74 88 C82 84 87 74 88 62 C89 42 80 26 60 26 Z"
          fill={SCARF}
          stroke="#ddd8cc"
        />
      }
    />
  )
}
