import { Link } from 'react-router-dom'
import { Logo } from '@/components/layout/Logo'
import { LanguageToggle } from '@/components/ui/LanguageToggle'
import { useLanguage } from '@/context/useLanguage'
import { NOTICE } from '@/features/privacy/notice'

export function PrivacyPage() {
  const { lang } = useLanguage()
  const notice = NOTICE[lang]
  return (
    <div className="min-h-dvh bg-surface">
      <header className="mx-auto flex max-w-3xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
        <Link to="/" aria-label="Shikkhok Lab home" className="rounded-lg">
          <Logo />
        </Link>
        <LanguageToggle />
      </header>
      <main
        id="main"
        tabIndex={-1}
        lang={lang}
        className="mx-auto max-w-3xl space-y-8 px-4 pt-4 pb-16 outline-none sm:px-6"
      >
        <div className="space-y-3">
          <h1 className="text-3xl font-bold tracking-tight">{notice.title}</h1>
          <p className="rounded-lg border border-accent-200 bg-accent-50 px-4 py-3 text-sm text-accent-900">
            {notice.draft}
          </p>
        </div>
        {notice.sections.map(({ heading, points }) => (
          <section key={heading} className="space-y-3">
            <h2 className="text-xl font-semibold">{heading}</h2>
            <ul className="list-disc space-y-2 pl-5 text-muted-800">
              {points.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </section>
        ))}
      </main>
    </div>
  )
}
