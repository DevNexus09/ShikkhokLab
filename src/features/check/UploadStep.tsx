import { ScanLine, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { useToast } from '@/context/useToast'
import { useAsync } from '@/lib/useAsync'
import { messageOf } from '@/lib/validate'
import { SAMPLE_PHOTOS, getPhotos, removePhoto } from '@/services/api'
import { PhotoGrid } from './PhotoGrid'
import { PhotoPicker } from './PhotoPicker'
import { sampleBatch } from './sampleSheets'
import { sentEarlier, type QueuedPhoto } from './uploadQueue'
import { useUploadQueue } from './useUploadQueue'

type UploadStepProps = { testId: string; onRead: (count: number) => void }

export function UploadStep({ testId, onRead }: UploadStepProps) {
  const { toast } = useToast()
  const { queue, photos } = useUploadQueue(testId)
  const [samples, setSamples] = useState<QueuedPhoto[]>([])
  // Photos sent in an earlier visit: they are on the server, without a preview here.
  const earlier = useAsync(() => getPhotos(testId), `waiting-photos:${testId}`)
  const before = sentEarlier(earlier.data ?? [], photos)

  const all = [...photos, ...samples]
  const sent = all.filter((p) => p.status === 'sent').length
  const failed = all.filter((p) => p.status === 'failed')
  const unsent = all.length - sent - failed.length
  const ready = sent + before

  async function remove(photo: QueuedPhoto) {
    if (photo.id.startsWith('sample-')) {
      setSamples((s) => s.filter((x) => x.id !== photo.id))
      return
    }
    try {
      if (photo.photoId) await removePhoto(testId, photo.photoId)
      await queue.remove(photo.id)
      earlier.reload() // it may have been in that list too
    } catch (e) {
      toast({ title: 'Not removed', description: messageOf(e), tone: 'error' })
    }
  }

  return (
    <div className="space-y-5">
      <PhotoPicker onFiles={(files) => void queue.add(files)} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-medium" aria-live="polite">
          {ready} {ready === 1 ? 'sheet' : 'sheets'} ready
          {unsent > 0 && ` · sending ${unsent}. You can keep adding photos.`}
        </p>
        {SAMPLE_PHOTOS && (
          <Button
            variant="secondary"
            size="sm"
            iconLeft={<Sparkles />}
            onClick={() =>
              setSamples(
                sampleBatch().map(({ id, url, name }) => ({
                  id,
                  name,
                  previewUrl: url,
                  status: 'sent',
                })),
              )
            }
          >
            Use sample batch (40 sheets)
          </Button>
        )}
      </div>

      {failed.length > 0 && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-danger-50 px-4 py-3 text-sm text-danger-700"
        >
          <p>
            {failed.length === 1 ? '1 photo was' : `${failed.length} photos were`} not sent:{' '}
            {failed[0].error}
          </p>
          <Button variant="outline" size="sm" onClick={queue.retryNow}>
            Try again
          </Button>
        </div>
      )}

      <PhotoGrid photos={all} onRemove={(p) => void remove(p)} />

      <div className="flex justify-end">
        <Button
          size="lg"
          iconLeft={<ScanLine />}
          disabled={ready === 0 || unsent > 0}
          onClick={() => onRead(ready)}
          className="w-full sm:w-auto"
        >
          Read sheets
        </Button>
      </div>
    </div>
  )
}
