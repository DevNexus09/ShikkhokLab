import { Bell, LogOut, Menu, X } from 'lucide-react'
import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Avatar } from '@/components/ui/Avatar'
import { Breadcrumbs } from '@/components/ui/Breadcrumbs'
import { Button } from '@/components/ui/Button'
import { IconButton } from '@/components/ui/IconButton'
import { LanguageToggle } from '@/components/ui/LanguageToggle'
import { useLanguage } from '@/context/useLanguage'
import { useRole } from '@/context/useRole'
import { FeedbackButton } from '@/features/feedback/FeedbackButton'
import { cn } from '@/lib/cn'
import { initials } from '@/lib/initials'
import { useAsync } from '@/lib/useAsync'
import { getNotifications, readNotification } from '@/services/api'
import type { AppNotification } from '@/types'
import { DemoTour } from './DemoTour'
import { Dropdown } from './Dropdown'
import { LogoMark } from './Logo'
import { NAV, crumbsFor } from './nav'
import { RoleSwitcher, UserIdentity } from './RoleSwitcher'
import { useRoleUserName } from './useRoleUser'
import { useSession } from './useSession'

type TopBarProps = {
  railExpanded: boolean
  onToggleRail: () => void
  onOpenSathi: () => void
}

export function TopBar({ railExpanded, onToggleRail, onOpenSathi }: TopBarProps) {
  const userName = useRoleUserName()
  const { account, role } = useRole()
  const { signOut } = useSession()
  const { t } = useLanguage()
  const { pathname } = useLocation()
  const exitLabel = t(account?.isDemo ? 'shell.exitDemo' : 'shell.signOut')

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
        {account?.isDemo && <DemoTour onOpenSathi={onOpenSathi} />}
        {account?.onboarded && <FeedbackButton />}
        <Button
          variant="outline"
          size="sm"
          iconLeft={<LogOut aria-hidden="true" />}
          aria-label={exitLabel}
          onClick={() => void signOut()}
          className="text-danger-700 max-md:hidden max-lg:size-11 max-lg:px-0"
        >
          <span className="hidden lg:inline">{exitLabel}</span>
        </Button>
        <LanguageToggle short className="md:hidden" />
        <LanguageToggle className="max-md:hidden" />
        <div className="hidden md:block">
          {/* Keyed so switching the demo user loads that user's notices. */}
          <NotificationsMenu key={account?.id} />
        </div>
        <div className="md:hidden">
          <Dropdown
            // Starts with the visible initials so voice-control users can say what they see.
            label={`${initials(userName)}, ${t('shell.account')}`}
            // Same name as the label, so the initials and the label never disagree while loading.
            trigger={<Avatar name={userName} size="md" />}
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
  const [read, setRead] = useState<ReadonlySet<string>>(new Set())
  const notices = data?.map((n) => ({ ...n, unread: n.unread && !read.has(n.id) }))
  const unread = notices?.filter((n) => n.unread).length ?? 0

  async function markRead({ id }: AppNotification) {
    setRead((r) => new Set(r).add(id))
    try {
      await readNotification(id)
    } catch {
      // Still unread on the server: show it so.
      setRead((r) => new Set([...r].filter((x) => x !== id)))
    }
  }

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
        {notices?.length === 0 && (
          <li className="px-4 py-3 text-sm text-muted-600">{t('shell.noNotifications')}</li>
        )}
        {notices?.map((n) => (
          <li key={n.id}>
            <Notice notice={n} onRead={() => void markRead(n)} />
          </li>
        ))}
      </ul>
    </Dropdown>
  )
}

/** An unread notice is a button: opening it marks it as read. */
function Notice({ notice: n, onRead }: { notice: AppNotification; onRead: () => void }) {
  const { t } = useLanguage()
  const body = (
    <>
      <span
        aria-hidden="true"
        className={cn(
          'mt-2 size-2 shrink-0 rounded-full',
          n.unread ? 'bg-primary-600' : 'bg-transparent',
        )}
      />
      <span>
        <span
          className={cn('block text-sm', n.unread ? 'font-semibold text-ink' : 'text-muted-700')}
        >
          {n.title}
        </span>
        <span className="mt-0.5 block text-xs text-muted-600">{n.time}</span>
      </span>
      {n.unread && <span className="sr-only">. {t('shell.markRead')}</span>}
    </>
  )
  return n.unread ? (
    <button
      type="button"
      onClick={onRead}
      className="flex min-h-11 w-full gap-3 px-4 py-3 text-left hover:bg-muted-50"
    >
      {body}
    </button>
  ) : (
    <div className="flex gap-3 px-4 py-3">{body}</div>
  )
}
