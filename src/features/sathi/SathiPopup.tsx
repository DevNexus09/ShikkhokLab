import { Maximize2, Minimize2, X } from 'lucide-react'
import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { LogoMark } from '@/components/layout/Logo'
import { IconButton } from '@/components/ui/IconButton'
import { LanguageToggle } from '@/components/ui/LanguageToggle'
import { useLanguage } from '@/context/useLanguage'
import { useRole } from '@/context/useRole'
import { cn } from '@/lib/cn'
import { messageOf } from '@/lib/validate'
import { askSathi } from '@/services/api'
import type { SathiMessage } from '@/types'
import { SathiEmpty, TypingIndicator } from './SathiEmpty'
import { SathiInput } from './SathiInput'
import { SathiBubble, SathiWriting } from './SathiBubble'

type Props = { open: boolean; onOpen: () => void; onClose: () => void }

/**
 * Shikkhok Sathi: floating launcher bottom-right plus a non-modal chat panel that can be
 * expanded. The conversation lives in state and resets on reload.
 */
export function SathiPopup({ open, onOpen, onClose }: Props) {
  const { t } = useLanguage()
  const { role } = useRole()
  const id = useId()
  const [messages, setMessages] = useState<SathiMessage[]>([])
  const [pending, setPending] = useState(false)
  /** The answer so far, while it is being written. Empty in the offline demo. */
  const [writing, setWriting] = useState('')
  const [expanded, setExpanded] = useState(false)
  const endRef = useRef<HTMLDivElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const launcherRef = useRef<HTMLButtonElement>(null)
  const wasOpen = useRef(false)

  const scrollToEnd = useCallback(() => endRef.current?.scrollIntoView({ block: 'end' }), [])
  useEffect(() => {
    scrollToEnd()
  }, [messages, pending, writing, scrollToEnd])

  // Move focus into the panel on open, and back to the launcher on close.
  useEffect(() => {
    if (open) panelRef.current?.querySelector<HTMLElement>('textarea, input')?.focus()
    else if (wasOpen.current) launcherRef.current?.focus()
    wasOpen.current = open
  }, [open])

  // On phones the panel is full-screen, so stop the page behind it from scrolling.
  useEffect(() => {
    if (!open || !window.matchMedia('(max-width: 639px)').matches) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
    }
  }, [open])

  async function ask(text: string) {
    if (pending) return
    setMessages((m) => [...m, { id: crypto.randomUUID(), role: 'user', text }])
    setPending(true)
    setWriting('')
    let reply: SathiMessage
    try {
      reply = await askSathi(text, role, { history: messages, onText: setWriting })
    } catch (e) {
      reply = { id: crypto.randomUUID(), role: 'sathi', text: messageOf(e) }
    }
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
            'fixed inset-0 z-50 flex h-dvh animate-sheet-up flex-col overflow-hidden bg-white text-ink',
            'sm:inset-auto sm:right-6 sm:bottom-6 sm:h-[min(38rem,calc(100dvh-3rem))] sm:w-[25rem] sm:rounded-2xl sm:border sm:border-line sm:shadow-lift',
            expanded && 'sm:h-[calc(100dvh-3rem)] sm:w-[min(50rem,calc(100vw-3rem))]',
          )}
        >
          <header className="flex items-center gap-2 border-b border-line py-2 pt-[max(0.5rem,env(safe-area-inset-top))] pr-1 pl-3 sm:gap-3 sm:pr-2 sm:pl-4">
            <LogoMark className="size-8 shrink-0" />
            <div className="min-w-0 flex-1">
              <h2 id={`${id}-title`} className="truncate leading-tight font-semibold">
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

          <div className="flex-1 overflow-y-auto overscroll-contain px-3 py-4 sm:px-4">
            {messages.length === 0 ? (
              <SathiEmpty onPick={ask} />
            ) : (
              <ol aria-label={t('sathi.conversation')} className="space-y-4">
                {messages.map((m) => (
                  <li key={m.id}>
                    <SathiBubble
                      message={m}
                      // The text has been read already as it arrived.
                      typeIn={!writing || m.id !== lastReply?.id}
                      onGrow={scrollToEnd}
                      onNavigate={onClose}
                    />
                  </li>
                ))}
                {pending && (
                  <li>{writing ? <SathiWriting text={writing} /> : <TypingIndicator />}</li>
                )}
              </ol>
            )}
            <div ref={endRef} />
          </div>

          <footer className="border-t border-line bg-muted-50 px-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-4">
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
