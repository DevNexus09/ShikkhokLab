import { X } from 'lucide-react'
import { useEffect, useId, useRef, type ReactNode } from 'react'
import { useLanguage } from '@/context/useLanguage'
import { cn } from '@/lib/cn'
import { IconButton } from './IconButton'

export type DialogShellProps = {
  open: boolean
  onClose: () => void
  title: ReactNode
  description?: string
  /** Extra controls shown before the close button. */
  headerActions?: ReactNode
  children: ReactNode
  footer?: ReactNode
}

/**
 * Shared base for Modal and Drawer. Native <dialog>.showModal() gives us the focus trap
 * (rest of page is inert), Esc-to-close and focus return for free.
 */
export function DialogShell({
  open,
  onClose,
  title,
  description,
  headerActions,
  children,
  footer,
  className,
}: DialogShellProps & { className: string }) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()
  const { t } = useLanguage()

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      aria-labelledby={`${id}-title`}
      aria-describedby={description ? `${id}-desc` : undefined}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className={cn(
        'flex-col bg-white p-0 text-ink shadow-lift backdrop:bg-ink/50 open:flex',
        className,
      )}
    >
      <header className="flex items-start justify-between gap-3 border-b border-line py-2 pr-2 pl-4 sm:pl-5">
        <div className="min-w-0 py-1.5">
          <h2 id={`${id}-title`} className="text-lg font-semibold">
            {title}
          </h2>
          {description && (
            <p id={`${id}-desc`} className="mt-0.5 text-sm text-muted-600">
              {description}
            </p>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {headerActions}
          <IconButton aria-label={t('action.close')} icon={<X />} onClick={onClose} />
        </div>
      </header>
      <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-5">{children}</div>
      {footer && (
        <footer className="flex flex-wrap justify-end gap-2 border-t border-line bg-muted-50 px-4 py-3 sm:px-5">
          {footer}
        </footer>
      )}
    </dialog>
  )
}
