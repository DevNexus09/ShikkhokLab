import { Link, NavLink } from 'react-router-dom'
import { useLanguage } from '@/context/useLanguage'
import { useRole } from '@/context/useRole'
import { cn } from '@/lib/cn'
import { Logo } from './Logo'
import { NAV } from './nav'
import { RoleSwitcher, UserIdentity } from './RoleSwitcher'

type SidebarProps = {
  /** Tablet only: rail expanded as an overlay. Desktop is always expanded. */
  expanded: boolean
  onNavigate: () => void
}

/** Hidden on mobile, 72px icon rail on tablet, 256px sidebar from 1024px. */
export function Sidebar({ expanded, onNavigate }: SidebarProps) {
  const { role } = useRole()
  const { t } = useLanguage()
  const items = NAV[role]
  // Text that is visible when expanded, screen-reader-only on the tablet rail.
  const wideText = expanded ? '' : 'sr-only lg:not-sr-only'

  return (
    <aside
      className={cn(
        'fixed inset-y-0 left-0 z-40 hidden flex-col border-r border-line bg-white md:flex',
        expanded ? 'w-64 shadow-lift lg:shadow-none' : 'w-18 lg:w-64',
      )}
    >
      <Link
        to={items[0].to}
        onClick={onNavigate}
        className={cn(
          'flex h-16 shrink-0 items-center px-4',
          !expanded && 'justify-center lg:justify-start lg:px-5',
        )}
      >
        <Logo textClassName={wideText} />
      </Link>

      <nav aria-label={t('nav.main')} className="flex-1 px-3 py-3">
        <ul className="space-y-1">
          {items.map(({ to, label, icon: Icon }) => (
            <li key={to} className="group relative">
              <NavLink
                to={to}
                end={to === '/app'}
                onClick={onNavigate}
                className={({ isActive }) =>
                  cn(
                    'flex min-h-11 items-center gap-3 rounded-lg px-3 font-medium transition-colors',
                    !expanded && 'justify-center lg:justify-start',
                    isActive
                      ? 'bg-primary-600 text-white'
                      : 'text-muted-700 hover:bg-primary-50 hover:text-primary-800',
                  )
                }
              >
                <Icon aria-hidden="true" className="size-5 shrink-0" />
                <span className={cn('truncate', wideText)}>{t(label)}</span>
              </NavLink>
              {!expanded && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none invisible absolute top-1/2 left-full z-50 ml-3 w-max -translate-y-1/2 rounded-md bg-ink px-2.5 py-1.5 text-xs font-medium text-white shadow-lift group-focus-within:visible group-hover:visible lg:hidden"
                >
                  {t(label)}
                </span>
              )}
            </li>
          ))}
        </ul>
      </nav>

      <div className={cn('border-t border-line p-3', !expanded && 'flex justify-center lg:block')}>
        {!expanded && (
          <div className="lg:hidden">
            <UserIdentity avatarOnly />
          </div>
        )}
        <div className={cn('space-y-3 p-1', !expanded && 'hidden lg:block')}>
          <UserIdentity />
          <RoleSwitcher />
        </div>
      </div>
    </aside>
  )
}
