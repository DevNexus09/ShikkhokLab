import { useRole } from '@/context/useRole'
import { useToast } from '@/context/useToast'
import { messageOf } from '@/lib/validate'
import { updatePreferences } from '@/services/api'
import type { Account, Preferences } from '@/types'

/** Saves something that returns the updated account, and says so if it fails. */
export function useSaveAccount() {
  const { setAccount } = useRole()
  const { toast } = useToast()

  return async (save: Promise<Account>, savedTitle?: string): Promise<boolean> => {
    try {
      setAccount(await save)
      if (savedTitle) toast({ title: savedTitle, tone: 'success' })
      return true
    } catch (e) {
      toast({ title: 'Not saved', description: messageOf(e), tone: 'error' })
      return false
    }
  }
}

/** The signed-in person's preferences; `set` shows the change at once and undoes it on failure. */
export function usePreferences() {
  const { account, setAccount } = useRole()
  const saveAccount = useSaveAccount()

  return {
    preferences: account?.preferences,
    set: async (changes: Partial<Preferences>) => {
      if (!account) return
      setAccount({ ...account, preferences: { ...account.preferences, ...changes } })
      if (!(await saveAccount(updatePreferences(changes)))) setAccount(account)
    },
  }
}
