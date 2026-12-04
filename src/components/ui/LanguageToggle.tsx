import { useLanguage } from '@/context/useLanguage'
import { cn } from '@/lib/cn'
import type { Lang } from '@/types/ui'

const options: [Lang, string][] = [
  ['en', 'English'],
  ['bn', 'বাংলা'],
]

export function LanguageToggle({ className }: { className?: string }) {
  const { lang, setLang } = useLanguage()
  return (
    <div
      role="group"
      aria-label="Language / ভাষা"
      className={cn('inline-flex rounded-lg border border-line bg-white p-0.5', className)}
    >
      {options.map(([code, label]) => (
        <button
          key={code}
          type="button"
          lang={code}
          aria-pressed={lang === code}
          onClick={() => setLang(code)}
          className={cn(
            'min-h-11 rounded-md px-3 text-sm font-semibold transition-colors sm:min-h-9',
            lang === code ? 'bg-primary-600 text-white' : 'text-muted-700 hover:bg-muted-100',
          )}
        >
          {label}
        </button>
      ))}
    </div>
  )
}
