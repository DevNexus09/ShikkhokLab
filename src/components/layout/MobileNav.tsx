import { Ellipsis, LogOut, type LucideIcon } from 'lucide-react'
import { useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { Drawer } from '@/components/ui/Drawer'
import { useLanguage } from '@/context/useLanguage'
import { useRole } from '@/context/useRole'
import { cn } from '@/lib/cn'
import { LogoMark } from './Logo'
import { NAV } from './nav'
import { useSession } from './useSession'

const MAX_TABS = 4
const tabClass =
  'flex min-h-16 min-w-0 flex-1 flex-col items-center justify-center gap-1 px-0.5 text-[0.6875rem] font-semibold leading-tight transition-colors'
const tileClass =
  'flex min-h-24 flex-col items-center justify-center gap-2 rounded-xl border px-2 py-3 text-center text-sm font-medium leading-tight transition-colors'

function TabIcon({ icon: Icon, active }: { icon: LucideIcon; active: boolean }) {
  return (
    <span className={cn('rounded-full px-4 py-1 transition-colors', active && 'bg-primary-100')}>
      <Icon aria-hidden="true" className="size-5" />
    </span>
  )
}

/** Fixed bottom tab bar below 768px: first 4 pages, then "More" for the rest and extras. */
export function MobileNav({ onOpenSathi }: { onOpenSathi: () => void }) {
  const { account, role } = useRole()
  const { signOut } = useSession()
  const { t } = useLanguage()
  const { pathname } = useLocation()
  const [moreOpen, setMoreOpen] = useState(false)
  const items = NAV[role]
  const tabs = items.slice(0, MAX_TABS)
  const rest = items.slice(MAX_TABS)
  const moreActive = rest.some((item) => pathname.startsWith(item.to))
  const close = () => setMoreOpen(false)

  return (
    <>
      <nav
        aria-label={t('nav.main')}
        className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
      >
        <ul className="flex">
          {tabs.map(({ to, label, short, icon }) => (
            <li key={to} className="flex min-w-0 flex-1">
              <NavLink
                to={to}
                end={to === '/app'}
                className={({ isActive }) =>
                  cn(tabClass, isActive ? 'text-primary-700' : 'text-muted-600 hover:text-ink')
                }
              >
                {({ isActive }) => (
                  <>
                    <TabIcon icon={icon} active={isActive} />
                    <span className="w-full truncate text-center">{t(short ?? label)}</span>
                  </>
                )}
              </NavLink>
            </li>
          ))}
          <li className="flex min-w-0 flex-1">
            <button
              type="button"
              aria-haspopup="dialog"
              aria-expanded={moreOpen}
              onClick={() => setMoreOpen(true)}
              className={cn(
                tabClass,
                moreActive || moreOpen ? 'text-primary-700' : 'text-muted-600 hover:text-ink',
              )}
            >
              <TabIcon icon={Ellipsis} active={moreActive || moreOpen} />
              <span className="w-full truncate text-center">{t('nav.more')}</span>
            </button>
          </li>
        </ul>
      </nav>

      <Drawer open={moreOpen} onClose={close} title={t('nav.more')}>
        <div className="space-y-3 pb-[env(safe-area-inset-bottom)]">
          <button
            type="button"
            onClick={() => {
              close()
              onOpenSathi()
            }}
            className="flex min-h-16 w-full items-center gap-3 rounded-xl border border-accent-200 bg-accent-50 px-4 text-left font-semibold text-ink transition-colors hover:bg-accent-100"
          >
            <LogoMark className="size-9" />
            <span className="min-w-0 flex-1">
              {t('nav.sathi')}
              <span className="block truncate text-xs font-normal text-muted-700">
                {t('sathi.subtitle')}
              </span>
            </span>
          </button>

          {rest.length > 0 && (
            <ul className="grid grid-cols-3 gap-2">
              {rest.map(({ to, label, icon: Icon }) => (
                <li key={to} className="flex">
                  <NavLink
                    to={to}
                    onClick={close}
                    className={({ isActive }) =>
                      cn(
                        tileClass,
                        'w-full',
                        isActive
                          ? 'border-primary-600 bg-primary-600 text-white'
                          : 'border-line bg-white text-ink hover:bg-primary-50',
                      )
                    }
                  >
                    <Icon aria-hidden="true" className="size-6" />
                    {t(label)}
                  </NavLink>
                </li>
              ))}
            </ul>
          )}

          <button
            type="button"
            onClick={() => {
              close()
              void signOut()
            }}
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-line font-semibold text-danger-700 transition-colors hover:bg-danger-50"
          >
            <LogOut aria-hidden="true" className="size-5" />
            {t(account?.isDemo ? 'shell.exitDemo' : 'shell.signOut')}
          </button>
        </div>
      </Drawer>
    </>
  )
}
