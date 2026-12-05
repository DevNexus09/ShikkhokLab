import { useId } from 'react'

const HAND = "'Segoe Print', 'Bradley Hand', 'Comic Sans MS', cursive"

/** A fake photo crop of a pencil answer: wobbly strokes, ruled paper, a smudge. */
export function HandwritingCrop({ answer, label }: { answer: string; label: string }) {
  const filter = useId()
  const fraction = /^(\d+)\/(\d+)$/.exec(answer)
  return (
    <svg
      viewBox="0 0 200 110"
      role="img"
      aria-label={label}
      className="h-28 w-full rounded-lg border border-line bg-[#fbfaf6]"
    >
      <defs>
        <filter id={filter}>
          <feTurbulence type="fractalNoise" baseFrequency="0.04" numOctaves="2" seed="3" />
          <feDisplacementMap in="SourceGraphic" scale="3.5" />
        </filter>
      </defs>
      <line x1="0" y1="96" x2="200" y2="96" stroke="#c7d7ee" />
      <rect
        x={fraction ? 48 : 14}
        y="8"
        width={fraction ? 104 : 172}
        height="94"
        fill="none"
        stroke="#111"
        strokeWidth="2"
      />
      <ellipse cx="118" cy="74" rx="22" ry="9" fill="#9ca3af" opacity="0.25" />
      <g
        filter={`url(#${filter})`}
        fill="#374151"
        stroke="#374151"
        fontFamily={HAND}
        transform="rotate(-4 100 55)"
      >
        {fraction ? (
          <>
            <text x="100" y="42" fontSize="30" textAnchor="middle" strokeWidth="0.6">
              {fraction[1]}
            </text>
            <path d="M78 52 Q100 49 123 53" fill="none" strokeWidth="2.4" strokeLinecap="round" />
            <text x="102" y="86" fontSize="30" textAnchor="middle" strokeWidth="0.6">
              {fraction[2]}
            </text>
          </>
        ) : (
          <text x="100" y="64" fontSize="18" textAnchor="middle" strokeWidth="0.4">
            {answer}
          </text>
        )}
      </g>
    </svg>
  )
}
