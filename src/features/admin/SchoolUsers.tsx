import { Badge } from '@/components/ui/Badge'
import { ErrorState } from '@/components/ui/ErrorState'
import { Skeleton } from '@/components/ui/Skeleton'
import { useLanguage } from '@/context/useLanguage'
import { useAsync } from '@/lib/useAsync'
import { getAdminUsers } from '@/services/api'
import { day } from './format'

/** Opening this list is written to the audit log. */
export function SchoolUsers({ schoolId }: { schoolId: string }) {
  const { t } = useLanguage()
  const { data, error, reload } = useAsync(() => getAdminUsers(schoolId), `admin-users:${schoolId}`)

  if (error) return <ErrorState error={error} onRetry={reload} />
  if (!data) return <Skeleton className="h-24" />
  return (
    <ul className="divide-y divide-line">
      {data.map((user) => (
        <li key={user.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
          <span className="font-medium">{user.name}</span>
          <span className="text-sm text-muted-600">
            {t(`role.${user.role}`)} · since {day(user.joinedAt)}
          </span>
          {user.isAdmin && <Badge>School admin</Badge>}
        </li>
      ))}
    </ul>
  )
}
