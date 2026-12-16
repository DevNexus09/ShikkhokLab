import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { Textarea } from '@/components/ui/Textarea'
import { useLanguage } from '@/context/useLanguage'
import { useToast } from '@/context/useToast'
import { FormError } from '@/features/login/FormError'
import { useSubmit } from '@/features/login/useSubmit'
import { compressPhoto } from '@/lib/compressPhoto'
import { sendFeedback } from '@/services/api'

const MAX_NOTE = 2000

/** A note to our team. The picture is chosen and seen by the sender: it may show student names. */
export function FeedbackDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useLanguage()
  const { toast } = useToast()
  const [note, setNote] = useState('')
  const [picture, setPicture] = useState<{ blob: Blob; url: string }>()
  const { busy, error, run } = useSubmit()

  useEffect(() => () => URL.revokeObjectURL(picture?.url ?? ''), [picture])

  const choose = (file: File | undefined) =>
    run(async () => {
      setPicture(undefined)
      if (!file) return
      const blob = await compressPhoto(file)
      setPicture({ blob, url: URL.createObjectURL(blob) })
    })

  const send = () =>
    run(async () => {
      const complete = await sendFeedback(note.trim(), picture?.blob)
      toast(
        complete
          ? { title: t('feedback.sent'), tone: 'success' }
          : { title: t('feedback.noPicture'), tone: 'info' },
      )
      setNote('')
      setPicture(undefined)
      onClose()
    })

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('feedback.open')}
      description={t('feedback.about')}
      footer={
        <Button loading={busy} disabled={!note.trim()} onClick={() => void send()}>
          {t('feedback.send')}
        </Button>
      }
    >
      <div className="space-y-4">
        <Textarea
          label={t('feedback.note')}
          required
          maxLength={MAX_NOTE}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
        <Input
          label={t('feedback.screenshot')}
          hint={t('feedback.warning')}
          type="file"
          accept="image/*"
          className="py-2"
          onChange={(e) => void choose(e.target.files?.[0])}
        />
        {picture && (
          <img
            src={picture.url}
            alt={t('feedback.preview')}
            className="max-h-64 w-full rounded-lg border border-line object-contain"
          />
        )}
        <FormError>{error}</FormError>
      </div>
    </Modal>
  )
}
