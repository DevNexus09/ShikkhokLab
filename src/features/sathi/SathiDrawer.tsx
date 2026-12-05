import { Sparkles } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Drawer } from '@/components/ui/Drawer'
import { LanguageToggle } from '@/components/ui/LanguageToggle'
import { useLanguage } from '@/context/useLanguage'
import { useRole } from '@/context/useRole'
import { askSathi } from '@/services/mockApi'
import type { SathiMessage } from '@/types'
import { SathiEmpty, TypingIndicator } from './SathiEmpty'
import { SathiInput } from './SathiInput'
import { SathiBubble } from './SathiBubble'

/** Shikkhok Sathi: scripted assistant. The conversation lives in state and resets on reload. */
export function SathiDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useLanguage()
  const { role } = useRole()
  const [messages, setMessages] = useState<SathiMessage[]>([])
  const [pending, setPending] = useState(false)
  const endRef = useRef<HTMLDivElement>(null)

  const scrollToEnd = useCallback(() => endRef.current?.scrollIntoView({ block: 'end' }), [])
  useEffect(() => {
    scrollToEnd()
  }, [messages, pending, scrollToEnd])

  async function ask(text: string) {
    if (pending) return
    setMessages((m) => [...m, { id: crypto.randomUUID(), role: 'user', text }])
    setPending(true)
    const reply = await askSathi(text, role)
    setPending(false)
    setMessages((m) => [...m, reply])
  }

  const lastReply = messages.findLast((m) => m.role === 'sathi')

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={
        <span className="flex items-center gap-2">
          <Sparkles aria-hidden="true" className="size-5 text-accent-600" />
          {t('nav.sathi')}
        </span>
      }
      description={t('sathi.subtitle')}
      headerActions={<LanguageToggle short />}
      footer={<SathiInput onSend={ask} disabled={pending} />}
      className="max-sm:h-dvh max-sm:max-h-none"
    >
      {messages.length === 0 ? (
        <SathiEmpty onPick={ask} />
      ) : (
        <ol aria-label={t('sathi.conversation')} className="space-y-4">
          {messages.map((m) => (
            <li key={m.id}>
              <SathiBubble message={m} onGrow={scrollToEnd} onNavigate={onClose} />
            </li>
          ))}
          {pending && (
            <li>
              <TypingIndicator />
            </li>
          )}
        </ol>
      )}
      <div ref={endRef} />
      <p className="sr-only" aria-live="polite">
        {lastReply?.text}
      </p>
    </Drawer>
  )
}
