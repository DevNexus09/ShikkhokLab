import { useLocation, useNavigate } from 'react-router-dom'
import { useRole } from '@/context/useRole'
import { useToast } from '@/context/useToast'
import { forgetAllPhotos } from '@/lib/photoStore'
import { demoLogin, logout } from '@/services/api'
import type { Account, Role } from '@/types'
import { NAV } from './nav'

/** The first page for a person: setup if it is unfinished, else their role's home. */
export function homeFor(account: Account): string {
  return account.onboarded ? NAV[account.role][0].to : '/onboarding'
}

export interface Session {
  /** After a sign-in: opens the page the person first asked for, or their home. */
  signedIn: (account: Account) => void
  /** Demo only: become the sample user with this role, then open `to`. */
  signInDemo: (role: Role, to: string) => Promise<void>
  signOut: () => Promise<void>
}

export function useSession(): Session {
  const { setAccount } = useRole()
  const { toast } = useToast()
  const navigate = useNavigate()
  const { state } = useLocation()

  const failed = (e: unknown) =>
    toast({
      tone: 'error',
      title: 'That did not work',
      description: e instanceof Error ? e.message : undefined,
    })

  return {
    signedIn: (account) => {
      const from = (state as { from?: string } | null)?.from
      setAccount(account)
      navigate((account.onboarded && from) || homeFor(account), { replace: true })
    },
    signInDemo: async (role, to) => {
      try {
        setAccount(await demoLogin(role))
        navigate(to)
      } catch (e) {
        failed(e)
      }
    },
    signOut: async () => {
      try {
        // First, so they go even if the server cannot be reached. Browser storage may be off.
        await forgetAllPhotos().catch(() => undefined)
        await logout()
        // A full load, so nothing from this account stays in memory on a shared computer.
        window.location.assign('/')
      } catch (e) {
        failed(e)
      }
    },
  }
}
