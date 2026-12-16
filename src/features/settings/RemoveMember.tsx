import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { Select } from '@/components/ui/Select'
import type { Team } from '@/types'

type Member = Team['members'][number]
const teaches = (m: Member) => m.role === 'teacher' || m.role === 'newTeacher'

interface RemoveMemberProps {
  member: Member
  team: Team
  onClose: () => void
  onRemove: (classesTo?: string) => Promise<boolean>
}

/** For someone who leaves the school. A teacher's classes need somebody to go on with them. */
export function RemoveMember({ member, team, onClose, onRemove }: RemoveMemberProps) {
  const [classesTo, setClassesTo] = useState('')
  const [busy, setBusy] = useState(false)
  const colleagues = team.members.filter((m) => teaches(m) && m.id !== member.id)

  async function remove() {
    setBusy(true)
    const done = await onRemove(classesTo || undefined)
    setBusy(false)
    if (done) onClose()
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={`Remove ${member.name}?`}
      description="They are signed out at once and can no longer see this school's students or tests."
      footer={
        <Button variant="danger" loading={busy} onClick={() => void remove()}>
          Remove from the school
        </Button>
      }
    >
      {teaches(member) ? (
        <Select
          label="Who takes over their classes?"
          hint="With every test and result. Needed only if they have classes."
          value={classesTo}
          onChange={(e) => setClassesTo(e.target.value)}
        >
          <option value="">Choose a teacher</option>
          {colleagues.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </Select>
      ) : (
        <p>Their own account stays. To come back, they need a new invitation.</p>
      )}
    </Modal>
  )
}
