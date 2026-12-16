import { AlertTriangle, Check, CloudOff, Loader2, X } from 'lucide-react'
import { IconButton } from '@/components/ui/IconButton'
import { cn } from '@/lib/cn'
import type { QueuedPhoto } from './uploadQueue'

const STATUS = {
  waiting: { text: 'Waiting to send', icon: CloudOff, tone: 'bg-white text-muted-700' },
  sending: { text: 'Sending', icon: Loader2, tone: 'bg-white text-primary-700' },
  sent: { text: 'Sent', icon: Check, tone: 'bg-primary-600 text-white' },
  failed: { text: 'Not sent', icon: AlertTriangle, tone: 'bg-danger-600 text-white' },
} as const

type PhotoGridProps = { photos: readonly QueuedPhoto[]; onRemove: (photo: QueuedPhoto) => void }

export function PhotoGrid({ photos, onRemove }: PhotoGridProps) {
  if (photos.length === 0) return null
  return (
    <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-8">
      {photos.map((p, i) => {
        const status = STATUS[p.status]
        return (
          <li key={p.id} className="relative">
            {p.previewUrl ? (
              <img
                src={p.previewUrl}
                alt={`Sheet ${i + 1}: ${p.name}`}
                className="aspect-[3/4] w-full rounded-lg border border-line object-cover"
              />
            ) : (
              <span className="flex aspect-[3/4] w-full items-center justify-center rounded-lg border border-line bg-muted-50 p-2 text-center text-xs break-all text-muted-700">
                {p.name}
              </span>
            )}
            <span
              title={p.error ?? status.text}
              className={cn(
                'absolute bottom-1 left-1 flex size-6 items-center justify-center rounded-full shadow-soft',
                status.tone,
              )}
            >
              <status.icon
                aria-hidden="true"
                className={cn('size-3.5', p.status === 'sending' && 'animate-spin')}
              />
              <span className="sr-only">{status.text}</span>
            </span>
            <IconButton
              aria-label={`Remove sheet ${i + 1}`}
              icon={<X />}
              variant="outline"
              size="sm"
              onClick={() => onRemove(p)}
              className="absolute top-1 right-1 rounded-full"
            />
          </li>
        )
      })}
    </ul>
  )
}
