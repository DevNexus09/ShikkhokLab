import { useCallback, useRef, useState, type ReactNode } from 'react'
import { Toast } from '@/components/ui/Toast'
import type { ToastInput } from '@/types/ui'
import { useLanguage } from './useLanguage'
import { ToastContext } from './useToast'

const DURATION_MS = 4500
const MAX_VISIBLE = 3

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<(ToastInput & { id: number })[]>([])
  const nextId = useRef(0)
  const { t } = useLanguage()

  const dismiss = useCallback((id: number) => setToasts((ts) => ts.filter((x) => x.id !== id)), [])

  const toast = useCallback(
    (input: ToastInput) => {
      const id = ++nextId.current
      setToasts((ts) => [...ts.slice(-(MAX_VISIBLE - 1)), { ...input, id }])
      window.setTimeout(() => dismiss(id), DURATION_MS)
    },
    [dismiss],
  )

  return (
    <ToastContext value={toast}>
      {children}
      <div
        aria-label="Notifications"
        role="region"
        className="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex flex-col items-center gap-2 px-4 sm:inset-x-auto sm:right-4 sm:items-end sm:px-0"
      >
        {toasts.map(({ id, ...rest }) => (
          <Toast
            key={id}
            {...rest}
            dismissLabel={t('action.close')}
            onDismiss={() => dismiss(id)}
          />
        ))}
      </div>
    </ToastContext>
  )
}
