import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { cn } from '@/lib/cn'

type DropdownProps = {
  label: string
  trigger: ReactNode
  children: ReactNode
  triggerClassName?: string
}

/** Disclosure panel under a trigger; closes on outside click and Escape (focus returns). */
export function Dropdown({ label, trigger, children, triggerClassName }: DropdownProps) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const panelId = useId()

  useEffect(() => {
    if (!open) return
    const onPointer = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setOpen(false)
      buttonRef.current?.focus()
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((o) => !o)}
        className={cn(
          'relative inline-flex size-11 items-center justify-center rounded-lg text-muted-700 transition-colors hover:bg-muted-100 hover:text-ink [&_svg]:size-5',
          triggerClassName,
        )}
      >
        {trigger}
      </button>
      <div
        id={panelId}
        hidden={!open}
        onClick={(e) => (e.target as HTMLElement).closest('a, [data-close]') && setOpen(false)}
        className="absolute top-full right-0 z-40 mt-2 w-80 max-w-[calc(100vw-2rem)] animate-fade-in rounded-xl border border-line bg-white shadow-lift"
      >
        {children}
      </div>
    </div>
  )
}
