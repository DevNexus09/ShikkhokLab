import { useLanguage } from '@/context/useLanguage'
import { useRole } from '@/context/useRole'

/** The signed-in person's name in the interface language ('…' while loading). */
export function useRoleUserName(): string {
  const { account } = useRole()
  const { lang } = useLanguage()
  return account ? (lang === 'bn' ? account.nameBn : account.name) : '…'
}
