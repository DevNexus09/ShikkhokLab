import { useLanguage } from '@/context/useLanguage'
import { cn } from '@/lib/cn'
import type { Lang } from '@/types/ui'

const options: [Lang, string, string][] = [
  ['en', 'English', 'EN'],
  ['bn', 'বাংলা', 'BN'],
]

export function LanguageToggle({ className, short }: { className?: string; short?: boolean }) {
  const { lang, setLang } = useLanguage()
  return (
    <div
      role="group"
      aria-label="Language / ভাষা"
      className={cn('inline-flex rounded-lg border border-line bg-white p-0.5', className)}
    >
      {options.map(([code, label, abbr]) => (
        <button
          key={code}
          type="button"
          lang={code}
          aria-pressed={lang === code}
          onClick={() => setLang(code)}
          className={cn(
            'min-h-11 rounded-md px-3 text-sm font-semibold transition-colors sm:min-h-9',
            // The device's own font: this one word is not worth a 72 KB Bangla font on every page.
            lang === 'en' && 'font-[system-ui]',
            lang === code ? 'bg-primary-600 text-white' : 'text-muted-700 hover:bg-muted-100',
          )}
        >
          {short ? (
            // Name is "EN (English)": it starts with the visible text, as WCAG 2.5.3 asks.
            <>
              {abbr}
              <span className="sr-only"> ({label})</span>
            </>
          ) : (
            label
          )}
        </button>
      ))}
    </div>
  )
}
