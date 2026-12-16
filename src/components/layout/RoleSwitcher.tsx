import { Link } from 'react-router-dom'
import { Avatar } from '@/components/ui/Avatar'
import { Select } from '@/components/ui/Select'
import { useLanguage } from '@/context/useLanguage'
import { ROLES, useRole } from '@/context/useRole'
import { useRoleUserName } from './useRoleUser'
import { NAV } from './nav'
import { useSession } from './useSession'

export function UserIdentity({ avatarOnly }: { avatarOnly?: boolean }) {
  const { account, role } = useRole()
  const { t } = useLanguage()
  const name = useRoleUserName()
  return (
    <div className="flex min-w-0 items-center gap-3">
      <Avatar name={name} size="md" />
      {!avatarOnly && (
        <div className="min-w-0">
          <p className="truncate font-semibold text-ink">{name}</p>
          <p className="truncate text-sm text-muted-600">{t(`role.${role}`)}</p>
          {account?.isPlatformAdmin && (
            <Link
              to="/app/admin"
              className="inline-flex min-h-11 items-center text-sm font-semibold text-primary-700 underline"
            >
              {t('shell.admin')}
            </Link>
          )}
        </div>
      )}
    </div>
  )
}

/** Jumps between the demo school's sample users. Real accounts have one role, so they see nothing. */
export function RoleSwitcher() {
  const { account, role } = useRole()
  const { signInDemo } = useSession()
  const { t } = useLanguage()
  if (!account?.isDemo) return null
  return (
    <Select
      label={t('shell.switchRole')}
      value={role}
      onChange={(e) => {
        const next = ROLES.find((r) => r === e.target.value) ?? role
        void signInDemo(next, NAV[next][0].to)
      }}
    >
      {ROLES.map((r) => (
        <option key={r} value={r}>
          {t(`role.${r}`)}
        </option>
      ))}
    </Select>
  )
}
