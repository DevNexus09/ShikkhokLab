import { createContext, useContext } from 'react'
import type { TKey } from '@/lib/i18n'
import type { Lang } from '@/types/ui'

export interface LanguageValue {
  lang: Lang
  setLang: (lang: Lang) => void
  t: (key: TKey) => string
}

export const LanguageContext = createContext<LanguageValue | null>(null)

export function useLanguage(): LanguageValue {
  const value = useContext(LanguageContext)
  if (!value) throw new Error('useLanguage must be used inside <LanguageProvider>')
  return value
}
