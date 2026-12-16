import { MessageSquarePlus } from 'lucide-react'
import { useState } from 'react'
import { IconButton } from '@/components/ui/IconButton'
import { useLanguage } from '@/context/useLanguage'
import { FeedbackDialog } from './FeedbackDialog'

export function FeedbackButton() {
  const { t } = useLanguage()
  const [open, setOpen] = useState(false)
  return (
    <>
      <IconButton
        aria-label={t('feedback.open')}
        icon={<MessageSquarePlus />}
        onClick={() => setOpen(true)}
      />
      <FeedbackDialog open={open} onClose={() => setOpen(false)} />
    </>
  )
}
