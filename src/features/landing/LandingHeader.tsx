import { Menu } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Logo } from '@/components/layout/Logo'
import { ButtonLink } from '@/components/ui/ButtonLink'
import { DialogShell } from '@/components/ui/DialogShell'
import { IconButton } from '@/components/ui/IconButton'
import { LanguageToggle } from '@/components/ui/LanguageToggle'
import { useLanguage } from '@/context/useLanguage'
import { TryDemoButton } from '@/features/landing/TryDemoButton'

const links = [
  ['#how-it-works', 'How it works'],
  ['#features', 'Features'],
  ['#for-schools', 'For schools'],
  ['#pricing', 'Pricing'],
] as const

export function LandingHeader() {
  const { t } = useLanguage()
  const [menuOpen, setMenuOpen] = useState(false)

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-surface/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4 sm:px-6 lg:px-8">
        <Link to="/" className="shrink-0 rounded-lg">
          <Logo />
        </Link>
        <nav aria-label="Page sections" className="ml-6 hidden lg:block">
          <ul className="flex gap-1">
            {links.map(([href, label]) => (
              <li key={href}>
                <a
                  href={href}
                  className="inline-flex min-h-11 items-center rounded-lg px-3 font-medium text-muted-700 hover:bg-muted-100 hover:text-ink"
                >
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <LanguageToggle className="hidden sm:inline-flex" />
          <ButtonLink to="/login" variant="ghost" size="sm" className="hidden md:inline-flex">
            {t('action.login')}
          </ButtonLink>
          <TryDemoButton size="sm" className="hidden sm:inline-flex">
            Try the demo
          </TryDemoButton>
          <IconButton
            aria-label="Open menu"
            aria-haspopup="dialog"
            icon={<Menu />}
            onClick={() => setMenuOpen(true)}
            className="lg:hidden"
          />
        </div>
      </div>

      <DialogShell
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        title="Menu"
        className="m-0 h-dvh max-h-none w-full max-w-none animate-fade-in"
      >
        <nav aria-label="Page sections">
          <ul className="divide-y divide-line">
            {links.map(([href, label]) => (
              <li key={href}>
                <a
                  href={href}
                  onClick={() => setMenuOpen(false)}
                  className="flex min-h-14 items-center font-display text-2xl font-semibold"
                >
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="mt-8 space-y-3">
          <LanguageToggle />
          <TryDemoButton size="lg" className="w-full">
            Try the demo
          </TryDemoButton>
          <ButtonLink to="/login" variant="outline" size="lg" className="w-full">
            {t('action.login')}
          </ButtonLink>
        </div>
      </DialogShell>
    </header>
  )
}
