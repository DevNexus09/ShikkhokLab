import { Maximize2, Minimize2, X } from 'lucide-react'
import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { LogoMark } from '@/components/layout/Logo'
import { IconButton } from '@/components/ui/IconButton'
import { LanguageToggle } from '@/components/ui/LanguageToggle'
import { useLanguage } from '@/context/useLanguage'
import { useRole } from '@/context/useRole'
import { cn } from '@/lib/cn'
import { askSathi } from '@/services/mockApi'
import type { SathiMessage } from '@/types'
import { SathiEmpty, TypingIndicator } from './SathiEmpty'
import { SathiInput } from './SathiInput'
import { SathiBubble } from './SathiBubble'

type Props = { open: boolean; onOpen: () => void; onClose: () => void }

/**
 * Shikkhok Sathi: floating launcher bottom-right plus a non-modal chat panel that can be
 * expanded. Scripted assistant; the conversation lives in state and resets on reload.
 */
export function SathiPopup({ open, onOpen, onClose }: Props) {
  const { t } = useLanguage()
  const { role } = useRole()
  const id = useId()
  const [messages, setMessages] = useState<SathiMessage[]>([])
  const [pending, setPending] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const endRef = useRef<HTMLDivElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const launcherRef = useRef<HTMLButtonElement>(null)
  const wasOpen = useRef(false)

  const scrollToEnd = useCallback(() => endRef.current?.scrollIntoView({ block: 'end' }), [])
  useEffect(() => {
    scrollToEnd()
  }, [messages, pending, scrollToEnd])

  // Move focus into the panel on open, and back to the launcher on close.
  useEffect(() => {
    if (open) panelRef.current?.querySelector<HTMLElement>('textarea, input')?.focus()
    else if (wasOpen.current) launcherRef.current?.focus()
    wasOpen.current = open
  }, [open])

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
    <>
      {!open && (
        <button
          ref={launcherRef}
          type="button"
          onClick={onOpen}
          aria-label={t('nav.sathi')}
          aria-haspopup="dialog"
          className="fixed right-4 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-40 inline-flex size-14 animate-pop-in items-center justify-center rounded-full border border-line bg-white shadow-lift transition-transform hover:scale-105 md:right-6 md:bottom-6"
        >
          <LogoMark className="size-9" />
        </button>
      )}

      {open && (
        <div
          ref={panelRef}
          role="dialog"
          aria-labelledby={`${id}-title`}
          aria-describedby={`${id}-desc`}
          onKeyDown={(e) => e.key === 'Escape' && onClose()}
          className={cn(
            'fixed inset-2 z-50 flex animate-sheet-up flex-col overflow-hidden rounded-2xl border border-line bg-white text-ink shadow-lift',
            'sm:inset-auto sm:right-6 sm:bottom-6 sm:h-[min(38rem,calc(100dvh-3rem))] sm:w-[25rem]',
            expanded && 'sm:h-[calc(100dvh-3rem)] sm:w-[min(50rem,calc(100vw-3rem))]',
          )}
        >
          <header className="flex items-center gap-3 border-b border-line py-2 pr-2 pl-4">
            <LogoMark className="size-8" />
            <div className="min-w-0 flex-1">
              <h2 id={`${id}-title`} className="truncate font-semibold">
                {t('nav.sathi')}
              </h2>
              <p id={`${id}-desc`} className="truncate text-xs text-muted-600">
                {t('sathi.subtitle')}
              </p>
            </div>
            <LanguageToggle short />
            <IconButton
              className="max-sm:hidden"
              aria-label={expanded ? 'Shrink chat' : 'Expand chat'}
              aria-pressed={expanded}
              icon={expanded ? <Minimize2 /> : <Maximize2 />}
              onClick={() => setExpanded((v) => !v)}
            />
            <IconButton aria-label={t('action.close')} icon={<X />} onClick={onClose} />
          </header>

          <div className="flex-1 overflow-y-auto px-4 py-4">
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
          </div>

          <footer className="border-t border-line bg-muted-50 px-4 py-3">
            <SathiInput onSend={ask} disabled={pending} />
          </footer>
        </div>
      )}
      <p className="sr-only" aria-live="polite">
        {lastReply?.text}
      </p>
    </>
  )
}
