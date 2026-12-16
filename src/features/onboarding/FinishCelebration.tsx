import { PartyPopper } from 'lucide-react'
import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { NAV } from '@/components/layout/nav'
import { ButtonLink } from '@/components/ui/ButtonLink'
import { useRole } from '@/context/useRole'

const COLOURS = [
  'bg-primary-500',
  'bg-accent-500',
  'bg-danger-500',
  'bg-info-500',
  'bg-primary-800',
]
// Deterministic spread so the burst looks the same in every demo.
const PIECES = Array.from({ length: 36 }, (_, i) => ({
  left: (i * 37) % 100,
  delay: (i % 9) * 0.12,
  duration: 1.6 + (i % 5) * 0.25,
  colour: COLOURS[i % COLOURS.length],
  round: i % 3 === 0,
}))

export function FinishCelebration() {
  const navigate = useNavigate()
  const { role } = useRole()
  const home = NAV[role][0].to

  useEffect(() => {
    const id = setTimeout(() => navigate(home), 3500)
    return () => clearTimeout(id)
  }, [navigate, home])

  return (
    <div className="relative overflow-hidden py-16 text-center">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        {PIECES.map((p, i) => (
          <span
            key={i}
            className={`absolute -top-4 block size-2.5 animate-confetti opacity-0 ${p.colour} ${p.round ? 'rounded-full' : 'rotate-12'}`}
            style={{
              left: `${p.left}%`,
              animationDelay: `${p.delay}s`,
              animationDuration: `${p.duration}s`,
            }}
          />
        ))}
      </div>
      <div role="status" className="relative">
        <PartyPopper aria-hidden="true" className="mx-auto size-14 text-accent-500" />
        <h1 className="mt-4 text-3xl font-bold tracking-tight">You&apos;re all set!</h1>
        <p className="mt-2 text-muted-600">Taking you to your lab…</p>
        <ButtonLink to={home} className="mt-6">
          Go to my lab now
        </ButtonLink>
      </div>
    </div>
  )
}
