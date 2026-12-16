import type { Role } from '@/types'

export const ROLE_OPTIONS: { value: Role; label: string }[] = [
  { value: 'teacher', label: 'Working teacher' },
  { value: 'newTeacher', label: 'New teacher / B.Ed student' },
  { value: 'mentor', label: 'Mentor' },
  { value: 'principal', label: 'Principal' },
]

export const roleLabel = (role: Role): string =>
  ROLE_OPTIONS.find((o) => o.value === role)?.label ?? role
