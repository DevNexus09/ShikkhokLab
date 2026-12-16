import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/Button'
import { Card, CardBody, CardHeader } from '@/components/ui/Card'
import { ErrorState } from '@/components/ui/ErrorState'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { Skeleton } from '@/components/ui/Skeleton'
import { useRole } from '@/context/useRole'
import { useToast } from '@/context/useToast'
import { ROLE_OPTIONS, roleLabel } from '@/features/login/roleOptions'
import { useAsync } from '@/lib/useAsync'
import { messageOf, phoneError } from '@/lib/validate'
import { cancelInvite, getTeam, inviteColleague, removeMember, setMentor } from '@/services/api'
import type { Role, Team } from '@/types'
import { RemoveMember } from './RemoveMember'

type Save = (change: Promise<Team>, done: string) => Promise<boolean>

/** For school admins: who is here, who each teacher's mentor is, and inviting colleagues. */
export function TeamSection() {
  const loaded = useAsync(getTeam, 'team')
  const [changed, setChanged] = useState<Team>()
  const { toast } = useToast()
  const team = changed ?? loaded.data

  const save: Save = async (change, done) => {
    try {
      setChanged(await change)
      toast({ title: done, tone: 'success' })
      return true
    } catch (e) {
      toast({ title: 'Not saved', description: messageOf(e), tone: 'error' })
      return false
    }
  }

  return (
    <Card id="team">
      <CardHeader
        title="Your school's team"
        description="A mentor sees only the sessions that their own teachers share."
      />
      <CardBody className="space-y-6">
        {loaded.error ? (
          <ErrorState error={loaded.error} onRetry={loaded.reload} />
        ) : !team ? (
          <Skeleton className="h-40" />
        ) : (
          <>
            <Members team={team} save={save} />
            <Invites team={team} save={save} />
          </>
        )}
        <InviteForm save={save} />
      </CardBody>
    </Card>
  )
}

function Members({ team, save }: { team: Team; save: Save }) {
  const { account } = useRole()
  const [leaving, setLeaving] = useState<Team['members'][number]>()
  const mentors = team.members.filter((m) => m.role === 'mentor')
  return (
    <ul aria-label="Members" className="divide-y divide-line">
      {team.members.map((m) => (
        <li key={m.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
          <span className="min-w-0">
            <span className="block font-semibold break-words">{m.name}</span>
            <span className="text-sm text-muted-600">
              {roleLabel(m.role)}
              {m.isAdmin && ' · Admin'}
            </span>
          </span>
          {(m.role === 'teacher' || m.role === 'newTeacher') && mentors.length > 0 && (
            <div className="w-full sm:w-56">
              <Select
                label={`Mentor for ${m.name}`}
                value={m.mentorId ?? ''}
                onChange={(e) =>
                  void save(setMentor(m.id, e.target.value || null), `Mentor updated for ${m.name}`)
                }
              >
                <option value="">No mentor</option>
                {mentors.map((mentor) => (
                  <option key={mentor.id} value={mentor.id}>
                    {mentor.name}
                  </option>
                ))}
              </Select>
            </div>
          )}
          {m.id !== account?.id && (
            <Button
              variant="outline"
              aria-label={`Remove ${m.name} from the school`}
              onClick={() => setLeaving(m)}
            >
              Remove
            </Button>
          )}
        </li>
      ))}
      {leaving && (
        <RemoveMember
          member={leaving}
          team={team}
          onClose={() => setLeaving(undefined)}
          onRemove={(classesTo) =>
            save(removeMember(leaving.id, classesTo), `${leaving.name} was removed`)
          }
        />
      )}
    </ul>
  )
}

function Invites({ team, save }: { team: Team; save: Save }) {
  if (team.invites.length === 0) return null
  return (
    <div>
      <h3 className="text-sm font-semibold">Waiting to join</h3>
      <ul className="mt-1 divide-y divide-line">
        {team.invites.map((i) => (
          <li key={i.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
            <span>
              <span className="block font-medium">{i.phone}</span>
              <span className="text-sm text-muted-600">{roleLabel(i.role)}</span>
            </span>
            <Button
              variant="outline"
              aria-label={`Cancel the invitation for ${i.phone}`}
              onClick={() => void save(cancelInvite(i.id), 'Invitation cancelled')}
            >
              Cancel
            </Button>
          </li>
        ))}
      </ul>
    </div>
  )
}

function InviteForm({ save }: { save: Save }) {
  const [phone, setPhone] = useState('')
  const [role, setRole] = useState<Role>('teacher')
  const [error, setError] = useState<string>()
  const [busy, setBusy] = useState(false)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    const problem = phoneError(phone)
    setError(problem)
    if (problem) return
    setBusy(true)
    if (await save(inviteColleague(phone, role), 'Invitation sent')) setPhone('')
    setBusy(false)
  }

  return (
    <form noValidate onSubmit={(e) => void onSubmit(e)} className="space-y-4">
      <h3 className="font-semibold">Invite a colleague</h3>
      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label="Their mobile number"
          type="tel"
          autoComplete="off"
          placeholder="01XXXXXXXXX"
          hint="We text them. They join by signing up with this number within 14 days. It does not work if they have already set up their own school."
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          error={error}
        />
        <Select label="Their role" value={role} onChange={(e) => setRole(e.target.value as Role)}>
          {ROLE_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </Select>
      </div>
      <Button type="submit" loading={busy}>
        Send invitation
      </Button>
    </form>
  )
}
