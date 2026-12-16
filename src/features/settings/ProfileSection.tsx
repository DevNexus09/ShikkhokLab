import { useState, type FormEvent } from 'react'
import { Avatar } from '@/components/ui/Avatar'
import { Button } from '@/components/ui/Button'
import { Card, CardBody, CardFooter, CardHeader } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { useRole } from '@/context/useRole'
import { updateProfile, updateSchoolSettings } from '@/services/api'
import type { Account } from '@/types'
import { useSaveAccount } from './useSaveAccount'

export function ProfileSection() {
  const { account } = useRole()
  // Keyed by person, so switching the demo user resets the form.
  return account ? <ProfileForm key={account.id} account={account} /> : null
}

function ProfileForm({ account }: { account: Account }) {
  const saveAccount = useSaveAccount()
  const [busy, setBusy] = useState(false)

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    const text = (name: string) => String(form.get(name) ?? '').trim()
    setBusy(true)
    const school = text('school')
    const renamed =
      !account.isAdmin ||
      school === account.school ||
      (await saveAccount(updateSchoolSettings({ name: school })))
    if (renamed)
      await saveAccount(
        updateProfile({
          name: text('name'),
          nameBn: text('nameBn'),
          subject: text('subject'),
          yearsTeaching: Number(text('yearsTeaching')),
        }),
        'Profile saved',
      )
    setBusy(false)
  }

  return (
    <Card id="profile">
      <CardHeader title="Profile" description="How you appear to mentors and your principal." />
      <form onSubmit={(e) => void save(e)}>
        <CardBody className="space-y-5">
          <div className="flex items-center gap-4">
            <Avatar name={account.name} size="lg" />
            <div className="min-w-0">
              <p className="truncate font-semibold text-ink">{account.name}</p>
              <p className="truncate text-sm text-muted-600">{account.school}</p>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Full name (English)"
              name="name"
              required
              maxLength={120}
              defaultValue={account.name}
              autoComplete="name"
            />
            <Input
              label="Full name (Bangla)"
              name="nameBn"
              required
              maxLength={120}
              lang="bn"
              defaultValue={account.nameBn}
            />
            <Input
              label="School"
              name="school"
              required
              maxLength={120}
              defaultValue={account.school}
              readOnly={!account.isAdmin}
              hint={account.isAdmin ? undefined : 'Only your school admin can change this.'}
            />
            <Input
              label="Subject"
              name="subject"
              required
              maxLength={120}
              defaultValue={account.subject}
            />
            <Input
              label="Years teaching"
              name="yearsTeaching"
              type="number"
              required
              min={0}
              max={60}
              defaultValue={account.yearsTeaching}
            />
            <Input
              label="Phone number"
              type="tel"
              readOnly
              placeholder="Not set"
              defaultValue={account.phone}
              hint="Checked at sign-up. Used for log-in codes and SMS reminders."
            />
          </div>
        </CardBody>
        <CardFooter>
          <Button type="submit" loading={busy}>
            Save profile
          </Button>
        </CardFooter>
      </form>
    </Card>
  )
}
