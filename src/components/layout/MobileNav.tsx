import { Ellipsis } from 'lucide-react'
import { useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { Drawer } from '@/components/ui/Drawer'
import { useLanguage } from '@/context/useLanguage'
import { useRole } from '@/context/useRole'
import { cn } from '@/lib/cn'
import { NAV } from './nav'

const MAX_TABS = 5
const tabClass =
  'flex min-h-16 flex-1 flex-col items-center justify-center gap-1 px-1 text-[0.7rem] font-semibold leading-tight transition-colors'

/** Fixed bottom tab bar below 768px; overflow items go under "More". */
export function MobileNav() {
  const { role } = useRole()
  const { t } = useLanguage()
  const { pathname } = useLocation()
  const [moreOpen, setMoreOpen] = useState(false)
  const items = NAV[role]
  const overflow = items.length > MAX_TABS
  const tabs = overflow ? items.slice(0, MAX_TABS - 1) : items
  const rest = overflow ? items.slice(MAX_TABS - 1) : []
  const moreActive = rest.some((item) => pathname.startsWith(item.to))

  return (
    <>
      <nav
        aria-label={t('nav.main')}
        className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        <ul className="flex">
          {tabs.map(({ to, label, short, icon: Icon }) => (
            <li key={to} className="flex flex-1">
              <NavLink
                to={to}
                end={to === '/app'}
                className={({ isActive }) =>
                  cn(tabClass, isActive ? 'text-primary-700' : 'text-muted-600 hover:text-ink')
                }
              >
                {({ isActive }) => (
                  <>
                    <span className={cn('rounded-full px-4 py-1', isActive && 'bg-primary-100')}>
                      <Icon aria-hidden="true" className="size-5" />
                    </span>
                    {t(short ?? label)}
                  </>
                )}
              </NavLink>
            </li>
          ))}
          {overflow && (
            <li className="flex flex-1">
              <button
                type="button"
                aria-haspopup="dialog"
                onClick={() => setMoreOpen(true)}
                className={cn(
                  tabClass,
                  moreActive ? 'text-primary-700' : 'text-muted-600 hover:text-ink',
                )}
              >
                <span className={cn('rounded-full px-4 py-1', moreActive && 'bg-primary-100')}>
                  <Ellipsis aria-hidden="true" className="size-5" />
                </span>
                {t('nav.more')}
              </button>
            </li>
          )}
        </ul>
      </nav>

      {overflow && (
        <Drawer open={moreOpen} onClose={() => setMoreOpen(false)} title={t('nav.more')}>
          <ul className="space-y-1 pb-[env(safe-area-inset-bottom)]">
            {rest.map(({ to, label, icon: Icon }) => (
              <li key={to}>
                <NavLink
                  to={to}
                  onClick={() => setMoreOpen(false)}
                  className={({ isActive }) =>
                    cn(
                      'flex min-h-12 items-center gap-3 rounded-lg px-3 font-medium',
                      isActive ? 'bg-primary-600 text-white' : 'text-ink hover:bg-primary-50',
                    )
                  }
                >
                  <Icon aria-hidden="true" className="size-5" />
                  {t(label)}
                </NavLink>
              </li>
            ))}
          </ul>
        </Drawer>
      )}
    </>
  )
}
