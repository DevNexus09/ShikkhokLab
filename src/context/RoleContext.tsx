import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { getAccount, onSignedOut } from '@/services/api'
import type { Account } from '@/types'
import { RoleContext } from './useRole'

/** Who is signed in. The server (or the mock) is the only source: nothing is stored here. */
export function RoleProvider({ children }: { children: ReactNode }) {
  const [account, setAccount] = useState<Account | null>()
  const [error, setError] = useState<Error>()

  const load = useCallback(
    () =>
      getAccount().then(setAccount, (e: unknown) =>
        setError(e instanceof Error ? e : new Error(String(e))),
      ),
    [],
  )
  useEffect(() => {
    void load()
    return onSignedOut(() => setAccount(null))
  }, [load])

  const value = useMemo(
    () => ({
      account,
      error,
      role: account?.role ?? ('teacher' as const),
      setAccount,
      reload: () => {
        setError(undefined)
        void load()
      },
    }),
    [account, error, load],
  )
  return <RoleContext value={value}>{children}</RoleContext>
}
