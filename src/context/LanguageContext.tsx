import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { translate } from '@/lib/i18n'
import type { Lang } from '@/types/ui'
import { LanguageContext } from './useLanguage'

const STORAGE_KEY = 'shikkhok-lab.lang'

function readStoredLang(): Lang {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'bn' ? 'bn' : 'en'
  } catch {
    return 'en' // storage blocked (private mode, sandboxed iframe)
  }
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Lang>(readStoredLang)

  useEffect(() => {
    document.documentElement.lang = lang
    try {
      localStorage.setItem(STORAGE_KEY, lang)
    } catch {
      // storage blocked: keep the choice in memory only
    }
  }, [lang])

  const value = useMemo(
    () => ({ lang, setLang, t: (key: Parameters<typeof translate>[1]) => translate(lang, key) }),
    [lang],
  )

  return <LanguageContext value={value}>{children}</LanguageContext>
}
