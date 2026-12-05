import { useRole } from '@/context/useRole'
import { useAsync } from '@/lib/useAsync'
import { getTeachers } from '@/services/mockApi'

/** Demo persona for the current role (one mock teacher per role). */
export function useRoleUser() {
  const { role } = useRole()
  const { data } = useAsync(getTeachers, 'teachers')
  return data?.find((teacher) => teacher.role === role)
}
