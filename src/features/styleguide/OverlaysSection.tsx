import { useState } from 'react'
import { Avatar } from '@/components/ui/Avatar'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Drawer } from '@/components/ui/Drawer'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { Textarea } from '@/components/ui/Textarea'
import { useLanguage } from '@/context/useLanguage'
import { useToast } from '@/context/useToast'
import { Demo, Section } from './Section'

const holders = [
  'Rina Akter',
  'Tomal Hossain',
  'Nusrat Jahan',
  'Arif Rahman',
  'Sadia Islam',
  'Mahin Chowdhury',
]

export function OverlaysSection() {
  const [modalOpen, setModalOpen] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const { t } = useLanguage()
  const { toast } = useToast()

  return (
    <Section
      id="overlays"
      title="Overlays"
      description="Modal is a full-screen sheet on mobile; Drawer comes up from the bottom on mobile and in from the right on desktop."
    >
      <Demo label="Modal and drawer">
        <Button onClick={() => setModalOpen(true)}>{t('action.shareMentor')}</Button>
        <Button variant="outline" onClick={() => setDrawerOpen(true)}>
          Who holds this misconception?
        </Button>
      </Demo>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={t('action.shareMentor')}
        description="Your mentor will see the replay and coach scores."
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              {t('action.cancel')}
            </Button>
            <Button
              onClick={() => {
                setModalOpen(false)
                toast({ tone: 'success', title: 'Shared with Mrs. Sultana' })
              }}
            >
              {t('action.shareMentor')}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Input label="Mentor" defaultValue="Mrs. Sultana Begum" />
          <Textarea
            label="What should they look at?"
            placeholder="e.g. My explanation at 2:10 confused Tomal."
          />
        </div>
      </Modal>

      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title="1/3 > 1/2"
        description="14 of 40 students hold this misconception."
        footer={<Button onClick={() => setDrawerOpen(false)}>{t('action.buildReteach')}</Button>}
      >
        <ul className="divide-y divide-line">
          {holders.map((name, i) => (
            <li key={name} className="flex items-center gap-3 py-3">
              <Avatar name={name} size="sm" />
              <span className="flex-1 font-medium">{name}</span>
              <Badge tone={i < 2 ? 'danger' : 'warning'}>{i < 2 ? 'Q3, Q7' : 'Q3'}</Badge>
            </li>
          ))}
        </ul>
      </Drawer>
    </Section>
  )
}
