import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { Textarea } from '@/components/ui/Textarea'
import { FormError } from '@/features/login/FormError'
import { useSubmit } from '@/features/login/useSubmit'
import { shareSessionWithMentor } from '@/services/api'

const MAX_NOTE = 500

type ShareDialogProps = {
  sessionId: string
  open: boolean
  onClose: () => void
  onShared: () => void
}

/** Shares a lesson with the mentor, with an optional note about what to look at. */
export function ShareDialog({ sessionId, open, onClose, onShared }: ShareDialogProps) {
  const [note, setNote] = useState('')
  const { busy, error, run } = useSubmit()

  const share = () =>
    run(async () => {
      await shareSessionWithMentor(sessionId, note)
      onShared()
    })

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Share with your mentor"
      description="They will see the replay and the coach scores."
      footer={
        <Button loading={busy} onClick={() => void share()}>
          Share
        </Button>
      }
    >
      <div className="space-y-4">
        <Textarea
          label="Note for your mentor (optional)"
          hint="For example: did I give Mitu enough time?"
          rows={3}
          maxLength={MAX_NOTE}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
        <FormError>{error}</FormError>
      </div>
    </Modal>
  )
}
