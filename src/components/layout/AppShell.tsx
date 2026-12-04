import { Info, Sparkles, X } from 'lucide-react'
import { useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { Drawer } from '@/components/ui/Drawer'
import { EmptyState } from '@/components/ui/EmptyState'
import { useLanguage } from '@/context/useLanguage'
import { MobileNav } from './MobileNav'
import { Sidebar } from './Sidebar'
import { TopBar } from './TopBar'
import type { ShellContext } from './useShell'

/** Layout for every /app/* route. */
export function AppShell() {
  const { t } = useLanguage()
  const { pathname } = useLocation()
  const [railExpanded, setRailExpanded] = useState(false)
  const [sathiOpen, setSathiOpen] = useState(false)
  const [bannerOpen, setBannerOpen] = useState(true)
  const closeRail = () => setRailExpanded(false)

  return (
    <div
      className="min-h-dvh bg-surface"
      onKeyDown={(e) => e.key === 'Escape' && railExpanded && closeRail()}
    >
      <a
        href="#main"
        className="sr-only z-50 rounded-lg bg-white px-4 py-3 font-semibold shadow-lift focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        {t('shell.skip')}
      </a>

      <Sidebar expanded={railExpanded} onNavigate={closeRail} />
      {railExpanded && (
        <button
          type="button"
          tabIndex={-1}
          aria-label={t('shell.closeMenu')}
          onClick={closeRail}
          className="fixed inset-0 z-35 hidden animate-fade-in bg-ink/40 md:block lg:hidden"
        />
      )}

      <div className="flex min-h-dvh flex-col md:pl-18 lg:pl-64">
        {bannerOpen && (
          <div className="flex items-center gap-2 border-b border-accent-200 bg-accent-50 py-0.5 pr-1 pl-4 text-xs text-accent-900 sm:pl-6 lg:pl-8">
            <Info aria-hidden="true" className="size-3.5 shrink-0" />
            <p className="min-w-0 flex-1">{t('shell.banner')}</p>
            <button
              type="button"
              aria-label={t('shell.dismissBanner')}
              onClick={() => setBannerOpen(false)}
              className="inline-flex size-11 shrink-0 items-center justify-center rounded-md hover:bg-accent-100 sm:size-8"
            >
              <X aria-hidden="true" className="size-4" />
            </button>
          </div>
        )}
        <TopBar
          railExpanded={railExpanded}
          onToggleRail={() => setRailExpanded((v) => !v)}
          onOpenSathi={() => setSathiOpen(true)}
        />
        <main
          id="main"
          tabIndex={-1}
          className="mx-auto w-full max-w-7xl flex-1 px-4 pt-6 pb-[calc(5.5rem+env(safe-area-inset-bottom))] outline-none sm:px-6 md:pb-10 lg:px-8"
        >
          <div key={pathname} className="animate-fade-in">
            <Outlet context={{ openSathi: () => setSathiOpen(true) } satisfies ShellContext} />
          </div>
        </main>
      </div>

      <MobileNav />

      <Drawer open={sathiOpen} onClose={() => setSathiOpen(false)} title={t('nav.sathi')}>
        <EmptyState icon={<Sparkles />} title={t('nav.sathi')} description={t('shell.sathiSoon')} />
      </Drawer>
    </div>
  )
}
