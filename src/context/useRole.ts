import { createContext, useContext } from 'react'
import type { Role } from '@/types'

export const ROLES: Role[] = ['teacher', 'newTeacher', 'mentor', 'principal']

export interface RoleValue {
  role: Role
  setRole: (role: Role) => void
}

export const RoleContext = createContext<RoleValue | null>(null)

export function useRole(): RoleValue {
  const value = useContext(RoleContext)
  if (!value) throw new Error('useRole must be used inside <RoleProvider>')
  return value
}
