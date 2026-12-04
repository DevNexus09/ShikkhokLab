import { useNavigate } from 'react-router-dom'
import { Avatar } from '@/components/ui/Avatar'
import { Select } from '@/components/ui/Select'
import { useLanguage } from '@/context/useLanguage'
import { ROLES, useRole } from '@/context/useRole'
import { useAsync } from '@/lib/useAsync'
import { getTeachers } from '@/services/mockApi'
import { NAV } from './nav'

/** Demo persona for the current role (one mock teacher per role). */
function useRoleUser() {
  const { role } = useRole()
  const { data } = useAsync(getTeachers, 'teachers')
  return data?.find((teacher) => teacher.role === role)
}

export function UserIdentity({ avatarOnly }: { avatarOnly?: boolean }) {
  const { role } = useRole()
  const { lang, t } = useLanguage()
  const user = useRoleUser()
  const name = user ? (lang === 'bn' ? user.nameBn : user.name) : '…'
  return (
    <div className="flex min-w-0 items-center gap-3">
      <Avatar name={name} size="md" />
      {!avatarOnly && (
        <div className="min-w-0">
          <p className="truncate font-semibold text-ink">{name}</p>
          <p className="truncate text-sm text-muted-600">{t(`role.${role}`)}</p>
        </div>
      )}
    </div>
  )
}

export function RoleSwitcher() {
  const { role, setRole } = useRole()
  const { t } = useLanguage()
  const navigate = useNavigate()
  return (
    <Select
      label={t('shell.switchRole')}
      value={role}
      onChange={(e) => {
        const next = ROLES.find((r) => r === e.target.value) ?? role
        setRole(next)
        navigate(NAV[next][0].to)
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
