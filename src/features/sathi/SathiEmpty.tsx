import { Sparkles } from 'lucide-react'
import { Skeleton } from '@/components/ui/Skeleton'
import { useLanguage } from '@/context/useLanguage'
import { useRole } from '@/context/useRole'
import { useAsync } from '@/lib/useAsync'
import { getSathiSuggestions } from '@/services/api'

export function SathiAvatar() {
  return (
    <span
      aria-hidden="true"
      className="flex size-8 shrink-0 items-center justify-center rounded-full bg-accent-100 text-accent-800"
    >
      <Sparkles className="size-4" />
    </span>
  )
}

export function SathiEmpty({ onPick }: { onPick: (question: string) => void }) {
  const { t } = useLanguage()
  const { role } = useRole()
  const { data } = useAsync(() => getSathiSuggestions(role), `sathi-suggestions:${role}`)

  return (
    <div className="space-y-6">
      <div className="flex gap-3">
        <SathiAvatar />
        <p className="rounded-2xl rounded-tl-sm bg-muted-50 px-4 py-3 leading-relaxed">
          {t('sathi.greeting')}
        </p>
      </div>
      <section aria-labelledby="sathi-try" hidden={data?.length === 0}>
        <h3 id="sathi-try" className="text-sm font-semibold text-muted-700">
          {t('sathi.try')}
        </h3>
        <ul className="mt-3 flex flex-wrap gap-2">
          {data
            ? data.map((q) => (
                <li key={q}>
                  <button
                    type="button"
                    onClick={() => onPick(q)}
                    className="min-h-11 rounded-2xl border border-line bg-white px-3.5 py-2 text-left text-sm text-ink transition-colors hover:border-primary-300 hover:bg-primary-50"
                  >
                    {q}
                  </button>
                </li>
              ))
            : [0, 1, 2, 3].map((i) => (
                <li key={i} className="w-full">
                  <Skeleton className="h-11 w-full rounded-2xl" />
                </li>
              ))}
        </ul>
      </section>
    </div>
  )
}

export function TypingIndicator() {
  const { t } = useLanguage()
  return (
    <div className="flex gap-3" role="status">
      <SathiAvatar />
      <span className="flex items-center gap-1 rounded-2xl rounded-tl-sm bg-muted-50 px-4 py-3.5">
        <span className="sr-only">{t('sathi.typing')}</span>
        {[0, 150, 300].map((d) => (
          <span
            key={d}
            aria-hidden="true"
            className="size-2 animate-typing-dot rounded-full bg-muted-600"
            style={{ animationDelay: `${d}ms` }}
          />
        ))}
      </span>
    </div>
  )
}
