import { Download } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Card, CardBody, CardHeader } from '@/components/ui/Card'
import { Select } from '@/components/ui/Select'
import { Switch } from '@/components/ui/Switch'
import { useRole } from '@/context/useRole'
import { useToast } from '@/context/useToast'
import { downloadFile } from '@/lib/download'
import { messageOf } from '@/lib/validate'
import { exportMyData, updateSchoolSettings } from '@/services/api'
import { ConsentForm } from './ConsentForm'
import { QualityConsent } from './QualityConsent'
import { usePreferences, useSaveAccount } from './useSaveAccount'

const KEEP_DAYS = [1, 7, 30] as const

export function PrivacySection() {
  const { account } = useRole()
  const { preferences, set } = usePreferences()
  const saveAccount = useSaveAccount()
  if (!account || !preferences) return null

  return (
    <Card id="privacy">
      <CardHeader title="Privacy and data" description="Student data stays with your school." />
      <CardBody className="space-y-6">
        <div className="divide-y divide-line">
          <Switch
            className="py-3"
            checked={preferences.rollOnly}
            onCheckedChange={(rollOnly) => void set({ rollOnly })}
            label="Show roll numbers instead of names"
            description="Useful when projecting results in class."
          />
          <Switch
            className="py-3"
            checked={preferences.autoShare}
            onCheckedChange={(autoShare) => void set({ autoShare })}
            label="Share every practice lesson with my mentor"
            description="From now on, each lesson goes to them once it is marked. Off: you choose each time."
          />
        </div>
        <Select
          label="Delete answer-sheet photos after"
          value={account.deletePhotosAfterDays}
          disabled={!account.isAdmin}
          hint={
            account.isAdmin
              ? 'For the whole school. Only the extracted answers are kept, not the images.'
              : 'Set for the whole school by your school admin.'
          }
          onChange={(e) => {
            const days = KEEP_DAYS.find((d) => String(d) === e.target.value)
            if (days) void saveAccount(updateSchoolSettings({ deletePhotosAfterDays: days }))
          }}
        >
          {KEEP_DAYS.map((d) => (
            <option key={d} value={d}>
              {d === 1 ? '1 day' : `${d} days`}
            </option>
          ))}
        </Select>
        <ConsentForm account={account} />
        {account.consentSignedBy && <QualityConsent account={account} />}
        <ExportButton />
      </CardBody>
    </Card>
  )
}

function ExportButton() {
  const { toast } = useToast()
  const [busy, setBusy] = useState(false)

  async function download() {
    setBusy(true)
    try {
      const file = await exportMyData()
      downloadFile(file, `shikkhok-lab-data.${file.type.endsWith('zip') ? 'zip' : 'json'}`)
    } catch (e) {
      toast({ title: 'Could not export', description: messageOf(e), tone: 'error' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Button
      variant="outline"
      loading={busy}
      iconLeft={<Download aria-hidden="true" />}
      onClick={() => void download()}
    >
      Download my data
    </Button>
  )
}
