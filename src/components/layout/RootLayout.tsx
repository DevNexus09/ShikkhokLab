import { Suspense, useEffect } from 'react'
import { Outlet, useMatches } from 'react-router-dom'
import { useLanguage } from '@/context/useLanguage'

const APP_NAME = 'Shikkhok Lab'

/** Wraps every route: skip link, document title, and the lazy-route fallback. */
export function RootLayout() {
  const { t } = useLanguage()
  const handle = useMatches().at(-1)?.handle as { title?: string } | undefined
  const title = handle?.title

  useEffect(() => {
    document.title = title ? `${title} · ${APP_NAME}` : APP_NAME
  }, [title])

  return (
    <>
      <a
        href="#main"
        className="sr-only z-60 rounded-lg bg-white px-4 py-3 font-semibold text-ink shadow-lift focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        {t('shell.skip')}
      </a>
      <Suspense fallback={<RouteFallback />}>
        <Outlet />
      </Suspense>
    </>
  )
}

export function RouteFallback() {
  return (
    <div role="status" className="flex min-h-[50dvh] items-center justify-center">
      <span className="size-8 animate-spin rounded-full border-4 border-primary-200 border-t-primary-600" />
      <span className="sr-only">Loading page</span>
    </div>
  )
}
