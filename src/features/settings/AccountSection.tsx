import { Download, LogOut } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { RoleSwitcher } from '@/components/layout/RoleSwitcher'
import { Button } from '@/components/ui/Button'
import { Card, CardBody, CardHeader } from '@/components/ui/Card'
import { Switch } from '@/components/ui/Switch'
import { useToast } from '@/context/useToast'

export function PrivacySection() {
  const [rollOnly, setRollOnly] = useState(false)
  const [autoShare, setAutoShare] = useState(true)
  const [deletePhotos, setDeletePhotos] = useState(true)
  const { toast } = useToast()

  return (
    <Card id="privacy">
      <CardHeader title="Privacy and data" description="Student data stays with your school." />
      <CardBody className="space-y-2">
        <div className="divide-y divide-line">
          <Switch
            className="py-3"
            checked={rollOnly}
            onCheckedChange={setRollOnly}
            label="Show roll numbers instead of names"
            description="Useful when projecting results in class."
          />
          <Switch
            className="py-3"
            checked={autoShare}
            onCheckedChange={setAutoShare}
            label="Share practice sessions with my mentor"
            description="Your mentor can see coach scores and replays."
          />
          <Switch
            className="py-3"
            checked={deletePhotos}
            onCheckedChange={setDeletePhotos}
            label="Delete answer-sheet photos after reading"
            description="Keep only the extracted answers, not the images."
          />
        </div>
        <Button
          variant="outline"
          iconLeft={<Download aria-hidden="true" />}
          onClick={() =>
            toast({ title: 'Export prepared', description: 'Demo only: no file was created.' })
          }
        >
          Download my data
        </Button>
      </CardBody>
    </Card>
  )
}

export function AccountSection() {
  const navigate = useNavigate()
  return (
    <Card id="account">
      <CardHeader title="Account" description="Switch the demo role or sign out." />
      <CardBody className="space-y-5">
        <RoleSwitcher />
        <Button
          variant="danger"
          iconLeft={<LogOut aria-hidden="true" />}
          onClick={() => navigate('/login')}
        >
          Sign out
        </Button>
      </CardBody>
    </Card>
  )
}
