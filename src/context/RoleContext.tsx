import { useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Role } from '@/types'
import { ROLES, RoleContext } from './useRole'

const STORAGE_KEY = 'shikkhok-lab.role'

function readStoredRole(): Role {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    return ROLES.find((r) => r === stored) ?? 'teacher'
  } catch {
    return 'teacher' // storage blocked (private mode, sandboxed iframe)
  }
}

export function RoleProvider({ children }: { children: ReactNode }) {
  const [role, setRole] = useState<Role>(readStoredRole)

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, role)
    } catch {
      // storage blocked: keep the choice in memory only
    }
  }, [role])

  const value = useMemo(() => ({ role, setRole }), [role])
  return <RoleContext value={value}>{children}</RoleContext>
}
