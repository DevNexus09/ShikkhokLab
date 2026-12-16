import { LogOut } from 'lucide-react'
import { RoleSwitcher } from '@/components/layout/RoleSwitcher'
import { useSession } from '@/components/layout/useSession'
import { Button } from '@/components/ui/Button'
import { Card, CardBody, CardHeader } from '@/components/ui/Card'
import { useRole } from '@/context/useRole'
import { useToast } from '@/context/useToast'
import { messageOf } from '@/lib/validate'
import { logoutOthers } from '@/services/api'
import { EmailCheck } from './EmailCheck'

export function AccountSection() {
  const { account } = useRole()
  const { signOut } = useSession()
  const { toast } = useToast()

  /** For a lost phone, or a shared computer left signed in. */
  async function signOutOthers() {
    try {
      await logoutOthers()
      toast({ title: 'Only this device is signed in now', tone: 'success' })
    } catch (e) {
      toast({ title: 'Not signed out', description: messageOf(e), tone: 'error' })
    }
  }

  return (
    <Card id="account">
      <CardHeader
        title="Account"
        description={
          account?.isDemo
            ? 'Switch the demo role or sign out.'
            : `Signed in as ${account?.email ?? account?.phone ?? account?.name}.`
        }
      />
      <CardBody className="space-y-5">
        <EmailCheck />
        <RoleSwitcher />
        <div className="flex flex-wrap gap-3">
          <Button
            variant="danger"
            iconLeft={<LogOut aria-hidden="true" />}
            onClick={() => void signOut()}
          >
            Sign out
          </Button>
          <Button variant="outline" onClick={() => void signOutOthers()}>
            Sign out my other devices
          </Button>
        </div>
      </CardBody>
    </Card>
  )
}
