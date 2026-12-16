import { Link, NavLink } from 'react-router-dom'
import { useLanguage } from '@/context/useLanguage'
import { useRole } from '@/context/useRole'
import { cn } from '@/lib/cn'
import { Logo } from './Logo'
import { NAV } from './nav'
import { RoleSwitcher, UserIdentity } from './RoleSwitcher'

type SidebarProps = {
  /** Opened with the menu button (touch tablets, which can't hover). */
  expanded: boolean
  onNavigate: () => void
}

// Fades in as the rail widens (rather than popping in); stays readable to screen readers.
const wideText =
  'opacity-0 transition-opacity duration-150 rail-open:opacity-100 rail-open:delay-150 motion-reduce:transition-none'

// Footer cross-fade; `invisible` keeps the hidden state out of tab order and the a11y tree.
const swap =
  'transition-[opacity,visibility,translate] duration-200 ease-out motion-reduce:transition-none'
const swapOut = cn(swap, 'rail-open:invisible rail-open:opacity-0')
const swapIn = cn(
  swap,
  'invisible translate-y-1 opacity-0 rail-open:visible rail-open:translate-y-0 rail-open:opacity-100 rail-open:delay-150',
)

/**
 * Hidden on mobile. From 768px a 72px icon rail that slides open to 256px over the page on
 * hover, keyboard focus, or the menu button. See the `rail-open` variant in index.css.
 */
export function Sidebar({ expanded, onNavigate }: SidebarProps) {
  const { role } = useRole()
  const { t } = useLanguage()
  const items = NAV[role]

  return (
    <aside
      data-expanded={expanded || undefined}
      className="rail fixed inset-y-0 left-0 z-40 hidden w-18 flex-col overflow-x-hidden border-r border-line bg-white transition-[width,box-shadow] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] md:flex rail-open:w-64 rail-open:delay-100 rail-open:shadow-lift motion-reduce:transition-none"
    >
      <Link
        to={items[0].to}
        onClick={onNavigate}
        className="flex h-16 shrink-0 items-center px-4.5"
      >
        <Logo textClassName={cn('whitespace-nowrap', wideText)} />
      </Link>

      <nav aria-label={t('nav.main')} className="flex flex-1 flex-col justify-center px-3 py-3">
        <ul className="space-y-1">
          {items.map(({ to, label, icon: Icon }) => (
            <li key={to}>
              <NavLink
                to={to}
                end={to === '/app'}
                onClick={onNavigate}
                title={t(label)}
                className={({ isActive }) =>
                  cn(
                    'flex min-h-11 items-center gap-3 rounded-lg px-3.5 font-medium whitespace-nowrap transition-colors duration-200 ease-out',
                    isActive
                      ? 'bg-primary-600 text-white'
                      : 'text-muted-700 hover:bg-primary-50 hover:text-primary-800',
                  )
                }
              >
                <Icon aria-hidden="true" className="size-5 shrink-0" />
                <span className={cn('min-w-0 truncate', wideText)}>{t(label)}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      {/* Both states share one grid cell so the footer keeps its height and the nav never shifts. */}
      <div className="grid grid-cols-[minmax(0,1fr)] border-t border-line p-3">
        <div className={cn('flex items-end justify-center [grid-area:1/1]', swapOut)}>
          <UserIdentity avatarOnly />
        </div>
        <div className={cn('w-58 space-y-3 p-1 [grid-area:1/1]', swapIn)}>
          <UserIdentity />
          <RoleSwitcher />
        </div>
      </div>
    </aside>
  )
}
