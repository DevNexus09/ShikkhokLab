import { Bell, LogOut, Menu, X } from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Breadcrumbs } from '@/components/ui/Breadcrumbs'
import { Button } from '@/components/ui/Button'
import { IconButton } from '@/components/ui/IconButton'
import { LanguageToggle } from '@/components/ui/LanguageToggle'
import { useLanguage } from '@/context/useLanguage'
import { useRole } from '@/context/useRole'
import { cn } from '@/lib/cn'
import { useAsync } from '@/lib/useAsync'
import { getNotifications } from '@/services/mockApi'
import { DemoTour } from './DemoTour'
import { Dropdown } from './Dropdown'
import { LogoMark } from './Logo'
import { NAV, crumbsFor } from './nav'
import { RoleSwitcher, UserIdentity } from './RoleSwitcher'

type TopBarProps = {
  railExpanded: boolean
  onToggleRail: () => void
  onOpenSathi: () => void
}

export function TopBar({ railExpanded, onToggleRail, onOpenSathi }: TopBarProps) {
  const { role, setRole } = useRole()
  const { t } = useLanguage()
  const { pathname } = useLocation()
  const navigate = useNavigate()

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-2 border-b border-line bg-surface/95 px-4 backdrop-blur sm:px-6 lg:px-8">
      <IconButton
        aria-label={t(railExpanded ? 'shell.closeMenu' : 'shell.openMenu')}
        aria-expanded={railExpanded}
        icon={railExpanded ? <X /> : <Menu />}
        onClick={onToggleRail}
        className="-ml-2 hidden md:inline-flex lg:hidden"
      />
      <Link to={NAV[role][0].to} className="-ml-1 rounded-lg p-1 md:hidden">
        <LogoMark />
        <span className="sr-only">Shikkhok Lab</span>
      </Link>
      <div className="hidden min-w-0 flex-1 md:block">
        <Breadcrumbs items={crumbsFor(pathname, role, t)} />
      </div>

      <div className="ml-auto flex items-center gap-1 sm:gap-2">
        <DemoTour onOpenSathi={onOpenSathi} />
        <Button
          variant="outline"
          size="sm"
          iconLeft={<LogOut aria-hidden="true" />}
          aria-label={t('shell.exitDemo')}
          onClick={() => {
            setRole('teacher')
            navigate('/')
          }}
          className="text-danger-700 max-md:hidden max-lg:size-11 max-lg:px-0"
        >
          <span className="hidden lg:inline">{t('shell.exitDemo')}</span>
        </Button>
        <LanguageToggle short className="md:hidden" />
        <LanguageToggle className="max-md:hidden" />
        <div className="hidden md:block">
          <NotificationsMenu />
        </div>
        <div className="md:hidden">
          <Dropdown
            label={t('shell.account')}
            trigger={<UserIdentity avatarOnly />}
            triggerClassName="hover:bg-transparent"
          >
            <div className="space-y-4 p-4">
              <UserIdentity />
              <RoleSwitcher />
            </div>
          </Dropdown>
        </div>
      </div>
    </header>
  )
}

function NotificationsMenu() {
  const { t } = useLanguage()
  const { data } = useAsync(getNotifications, 'notifications')
  const unread = data?.filter((n) => n.unread).length ?? 0
  return (
    <Dropdown
      label={`${t('shell.notifications')}${unread ? ` (${unread})` : ''}`}
      trigger={
        <>
          <Bell aria-hidden="true" />
          {unread > 0 && (
            <span className="absolute top-2 right-2 size-2.5 rounded-full bg-danger-600 ring-2 ring-surface" />
          )}
        </>
      }
    >
      <h2 className="border-b border-line px-4 py-3 font-semibold">{t('shell.notifications')}</h2>
      <ul className="divide-y divide-line">
        {data?.map((n) => (
          <li key={n.id} className="flex gap-3 px-4 py-3">
            <span
              aria-hidden="true"
              className={cn(
                'mt-2 size-2 shrink-0 rounded-full',
                n.unread ? 'bg-primary-600' : 'bg-transparent',
              )}
            />
            <div>
              <p className={cn('text-sm', n.unread ? 'font-semibold text-ink' : 'text-muted-700')}>
                {n.title}
              </p>
              <p className="mt-0.5 text-xs text-muted-600">{n.time}</p>
            </div>
          </li>
        ))}
      </ul>
    </Dropdown>
  )
}
