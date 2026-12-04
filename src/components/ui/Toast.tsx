import { CircleAlert, CircleCheck, Info, X } from 'lucide-react'
import { cn } from '@/lib/cn'
import type { ToastInput } from '@/types/ui'
import { IconButton } from './IconButton'

const tones = {
  success: { icon: CircleCheck, className: 'text-success-600' },
  error: { icon: CircleAlert, className: 'text-danger-600' },
  info: { icon: Info, className: 'text-info-600' },
}

type ToastProps = ToastInput & { onDismiss: () => void; dismissLabel: string }

export function Toast({ title, description, tone = 'info', onDismiss, dismissLabel }: ToastProps) {
  const { icon: Icon, className } = tones[tone]
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className="pointer-events-auto flex w-full max-w-sm animate-sheet-up items-start gap-3 rounded-xl border border-line bg-white py-2 pr-2 pl-4 shadow-lift"
    >
      <Icon aria-hidden="true" className={cn('mt-2.5 size-5 shrink-0', className)} />
      <div className="min-w-0 flex-1 py-2">
        <p className="font-semibold text-ink">{title}</p>
        {description && <p className="mt-0.5 text-sm text-muted-600">{description}</p>}
      </div>
      <IconButton aria-label={dismissLabel} icon={<X />} size="sm" onClick={onDismiss} />
    </div>
  )
}
