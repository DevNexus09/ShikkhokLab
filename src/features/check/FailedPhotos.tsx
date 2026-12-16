import { Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Select } from '@/components/ui/Select'
import { useToast } from '@/context/useToast'
import { useAsync } from '@/lib/useAsync'
import { messageOf } from '@/lib/validate'
import { assignPhoto, getPhotos, removePhoto } from '@/services/api'
import type { Photo, Student } from '@/types'
import { CAN_ASSIGN, FAILURES } from './photoFailures'
import { checkStepPath } from './checkFormat'

type FailedPhotosProps = {
  testId: string
  /** Students whose sheet has not been read yet. */
  missing: Student[]
}

/** Every photo that could not be read, why, and how to fix it. Nothing when all were fine. */
export function FailedPhotos({ testId, missing }: FailedPhotosProps) {
  const { data, reload } = useAsync(() => getPhotos(testId), `photos:${testId}`)
  const failed = data?.filter((p) => p.status === 'failed') ?? []
  if (failed.length === 0) return null

  return (
    <section aria-labelledby="failed-photos" className="space-y-4">
      <div>
        <h2 id="failed-photos" className="text-xl font-semibold">
          {failed.length === 1 ? '1 photo needs you' : `${failed.length} photos need you`}
        </h2>
        <p className="mt-0.5 text-sm text-muted-600">
          The other sheets are not affected. Fix these, or remove them.
        </p>
      </div>
      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {failed.map((photo, i) => (
          <li key={photo.id}>
            <FailedPhoto
              testId={testId}
              photo={photo}
              number={i + 1}
              missing={missing}
              onRemoved={reload}
            />
          </li>
        ))}
      </ul>
    </section>
  )
}

type FailedPhotoProps = FailedPhotosProps & {
  photo: Photo
  number: number
  onRemoved: () => void
}

function FailedPhoto({ testId, photo, number, missing, onRemoved }: FailedPhotoProps) {
  const navigate = useNavigate()
  const { toast } = useToast()
  const [studentId, setStudentId] = useState('')
  const [busy, setBusy] = useState(false)
  const { reason, fix } = FAILURES[photo.failure ?? 'unreadable']
  const canAssign = photo.failure && CAN_ASSIGN.includes(photo.failure) && missing.length > 0

  async function run(action: () => Promise<void>, then: () => void) {
    setBusy(true)
    try {
      await action()
      then()
    } catch (e) {
      toast({ title: 'That did not work', description: messageOf(e), tone: 'error' })
    }
    setBusy(false)
  }

  return (
    <Card className="flex h-full flex-col gap-3 p-4">
      <div className="flex-1">
        <p className="font-semibold">
          Photo {number}: {reason}
        </p>
        <p className="mt-1 text-sm text-muted-700">{fix}</p>
      </div>
      {canAssign && (
        <div className="space-y-3">
          <Select
            label={`Whose sheet is photo ${number}?`}
            value={studentId}
            onChange={(e) => setStudentId(e.target.value)}
          >
            <option value="">Choose a student</option>
            {missing.map((s) => (
              <option key={s.id} value={s.id}>
                {s.roll}. {s.name}
              </option>
            ))}
          </Select>
          <Button
            className="w-full"
            disabled={!studentId}
            loading={busy}
            onClick={() =>
              void run(
                () => assignPhoto(testId, photo.id, studentId),
                () => navigate(checkStepPath(testId, 'read')),
              )
            }
          >
            Read this sheet
          </Button>
        </div>
      )}
      <Button
        variant="outline"
        iconLeft={<Trash2 />}
        loading={busy}
        aria-label={`Remove photo ${number}`}
        onClick={() => void run(() => removePhoto(testId, photo.id), onRemoved)}
      >
        Remove
      </Button>
    </Card>
  )
}
