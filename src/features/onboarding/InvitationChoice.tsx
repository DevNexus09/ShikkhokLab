import { Button } from '@/components/ui/Button'
import { Card, CardBody } from '@/components/ui/Card'
import { useRole } from '@/context/useRole'
import { FormError } from '@/features/login/FormError'
import { roleLabel } from '@/features/login/roleOptions'
import { useSubmit } from '@/features/login/useSubmit'
import { acceptInvite } from '@/services/api'
import type { MyInvite } from '@/types'

type InvitationChoiceProps = {
  invites: MyInvite[]
  onJoined: () => void
  onOwnSchool: () => void
}

/** Shown before setup when a school has invited this person's phone number. */
export function InvitationChoice({ invites, onJoined, onOwnSchool }: InvitationChoiceProps) {
  const { setAccount } = useRole()
  const { busy, error, run } = useSubmit()

  const join = (invite: MyInvite) =>
    run(async () => {
      setAccount(await acceptInvite(invite.id))
      onJoined()
    })

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">You are invited</h1>
        <p className="mt-1 text-muted-600">Join only if you know this school.</p>
      </div>
      <ul className="space-y-3">
        {invites.map((invite) => (
          <li key={invite.id}>
            <Card>
              <CardBody className="flex flex-wrap items-center justify-between gap-4">
                <span className="min-w-0">
                  <span className="block font-semibold break-words">{invite.school}</span>
                  <span className="text-sm text-muted-600">as {roleLabel(invite.role)}</span>
                </span>
                <Button
                  loading={busy}
                  aria-label={`Join ${invite.school}`}
                  onClick={() => void join(invite)}
                >
                  Join
                </Button>
              </CardBody>
            </Card>
          </li>
        ))}
      </ul>
      <FormError>{error}</FormError>
      <Button variant="ghost" onClick={onOwnSchool}>
        Set up a different school instead
      </Button>
    </div>
  )
}
