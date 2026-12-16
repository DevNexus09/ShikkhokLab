import { createContext, useContext } from 'react'
import type { Account, Role } from '@/types'

export const ROLES: Role[] = ['teacher', 'newTeacher', 'mentor', 'principal']

export interface RoleValue {
  /** undefined while loading, null when nobody is signed in. */
  account: Account | null | undefined
  /** Set when the session could not be checked, e.g. the server is down. */
  error: Error | undefined
  /** The signed-in person's role ("teacher" until known). */
  role: Role
  /** Call with the account an API function returns after signing in or saving settings. */
  setAccount: (account: Account | null) => void
  reload: () => void
}

export const RoleContext = createContext<RoleValue | null>(null)

export function useRole(): RoleValue {
  const value = useContext(RoleContext)
  if (!value) throw new Error('useRole must be used inside <RoleProvider>')
  return value
}
