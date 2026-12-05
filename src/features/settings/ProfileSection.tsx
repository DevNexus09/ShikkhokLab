import type { FormEvent } from 'react'
import { useRoleUser } from '@/components/layout/useRoleUser'
import { Avatar } from '@/components/ui/Avatar'
import { Button } from '@/components/ui/Button'
import { Card, CardBody, CardFooter, CardHeader } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { Skeleton } from '@/components/ui/Skeleton'
import { useToast } from '@/context/useToast'

/** Profile for the demo persona of the current role. Saving only shows a toast. */
export function ProfileSection() {
  const user = useRoleUser()
  const { toast } = useToast()

  function save(e: FormEvent) {
    e.preventDefault()
    toast({ title: 'Profile saved', tone: 'success' })
  }

  return (
    <Card id="profile">
      <CardHeader title="Profile" description="How you appear to mentors and your principal." />
      {!user ? (
        <CardBody>
          <Skeleton className="h-40" />
        </CardBody>
      ) : (
        <form onSubmit={save} key={user.id}>
          <CardBody className="space-y-5">
            <div className="flex items-center gap-4">
              <Avatar name={user.name} size="lg" />
              <div className="min-w-0">
                <p className="truncate font-semibold text-ink">{user.name}</p>
                <p className="truncate text-sm text-muted-600">{user.school}</p>
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="Full name (English)" defaultValue={user.name} autoComplete="name" />
              <Input label="Full name (Bangla)" lang="bn" defaultValue={user.nameBn} />
              <Input label="School" defaultValue={user.school} autoComplete="organization" />
              <Input label="Subject" defaultValue={user.subject} />
              <Input
                label="Years teaching"
                type="number"
                min={0}
                max={50}
                defaultValue={user.yearsTeaching}
              />
              <Input
                label="Phone number"
                type="tel"
                autoComplete="tel"
                placeholder="01XXXXXXXXX"
                hint="Used for SMS reminders only."
              />
            </div>
          </CardBody>
          <CardFooter>
            <Button type="submit">Save profile</Button>
          </CardFooter>
        </form>
      )}
    </Card>
  )
}
