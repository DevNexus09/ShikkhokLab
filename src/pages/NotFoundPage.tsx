import { Home } from 'lucide-react'
import { ButtonLink } from '@/components/ui/ButtonLink'
import { useLanguage } from '@/context/useLanguage'

/** A fraction pie with one slice wandered off: the page that went missing. */
function LostSlice() {
  return (
    <svg viewBox="0 0 200 160" aria-hidden="true" className="w-56 max-w-full">
      <circle
        cx="80"
        cy="85"
        r="56"
        className="fill-primary-50 stroke-primary-600"
        strokeWidth="4"
      />
      <path
        d="M80 85 L80 29 M80 85 L128.5 113 M80 85 L31.5 113"
        className="stroke-primary-600"
        strokeWidth="4"
      />
      <path
        d="M80 85 L80 29 A56 56 0 0 1 128.5 113 Z"
        className="fill-surface stroke-line-strong"
        strokeWidth="3"
        strokeDasharray="6 6"
      />
      <g transform="translate(112 -8) rotate(18)">
        <path
          d="M40 80 L40 24 A56 56 0 0 1 88.5 52 Z"
          className="fill-accent-400 stroke-accent-700"
          strokeWidth="4"
          strokeLinejoin="round"
        />
        <circle cx="58" cy="50" r="3" className="fill-ink" />
        <circle cx="70" cy="56" r="3" className="fill-ink" />
      </g>
      <text
        x="150"
        y="150"
        className="fill-muted-600 font-display"
        fontSize="16"
        textAnchor="middle"
      >
        1/3 ?
      </text>
    </svg>
  )
}

export function NotFoundPage() {
  const { t } = useLanguage()
  return (
    <main
      id="main"
      tabIndex={-1}
      className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-surface px-4 py-12 text-center outline-none"
    >
      <LostSlice />
      <div className="max-w-md space-y-2">
        <p className="font-display text-sm font-semibold tracking-wide text-accent-800 uppercase">
          404
        </p>
        <h1 className="font-display text-3xl font-bold text-ink">{t('page.notFound')}</h1>
        <p className="text-muted-700">
          One slice of the lesson wandered off. The page you asked for does not exist or has moved.
        </p>
      </div>
      <div className="flex flex-wrap justify-center gap-3">
        <ButtonLink to="/">
          <Home aria-hidden="true" /> Back to home
        </ButtonLink>
        <ButtonLink to="/app" variant="outline">
          Open the app
        </ButtonLink>
      </div>
    </main>
  )
}
