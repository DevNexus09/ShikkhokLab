import { Keyboard, Mic } from 'lucide-react'
import { useState } from 'react'
import { Card, CardBody, CardHeader } from '@/components/ui/Card'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { Select } from '@/components/ui/Select'
import { Switch } from '@/components/ui/Switch'
import { useLanguage } from '@/context/useLanguage'
import type { Lang } from '@/types'

// shortcut: preferences other than language live in local state and reset on reload; fine for the demo
export function PreferencesSection() {
  const { lang, setLang } = useLanguage()
  const [mode, setMode] = useState<'voice' | 'text'>('voice')
  const [classSize, setClassSize] = useState('5')
  const [captions, setCaptions] = useState(true)

  return (
    <Card id="preferences">
      <CardHeader title="Language and practice" description="How the app talks to you." />
      <CardBody className="space-y-6">
        <SegmentedControl<Lang>
          label="Interface language"
          value={lang}
          onChange={setLang}
          options={[
            { value: 'en', label: 'English' },
            { value: 'bn', label: <span lang="bn">বাংলা</span> },
          ]}
        />
        <SegmentedControl
          label="Default practice mode"
          value={mode}
          onChange={setMode}
          options={[
            { value: 'voice', label: 'Voice', icon: <Mic aria-hidden="true" /> },
            { value: 'text', label: 'Text', icon: <Keyboard aria-hidden="true" /> },
          ]}
        />
        <Select
          label="Simulated students per session"
          value={classSize}
          onChange={(e) => setClassSize(e.target.value)}
          hint="Simulated students always speak Bangla."
        >
          <option value="3">3 students</option>
          <option value="5">5 students</option>
        </Select>
        <Switch
          checked={captions}
          onCheckedChange={setCaptions}
          label="Show captions in practice"
          description="Display what each student says as text under their seat."
        />
      </CardBody>
    </Card>
  )
}

const NOTIFICATIONS = [
  ['mentor', 'Mentor comments', 'When a mentor reviews a session you shared.'],
  ['recheck', 'Re-check reminders', 'Two weeks after a reteach, remind me to run the re-check.'],
  ['weekly', 'Weekly summary', 'A short Sunday-morning report on your classes.'],
  ['sms', 'SMS as well as in-app', 'Send the alerts above to my phone too.'],
] as const

export function NotificationsSection() {
  const [on, setOn] = useState<Record<string, boolean>>({
    mentor: true,
    recheck: true,
    weekly: false,
    sms: false,
  })
  return (
    <Card id="notifications">
      <CardHeader title="Notifications" description="Choose what we tell you about." />
      <CardBody className="divide-y divide-line py-1">
        {NOTIFICATIONS.map(([key, label, description]) => (
          <Switch
            key={key}
            className="py-3"
            checked={on[key]}
            onCheckedChange={(v) => setOn((s) => ({ ...s, [key]: v }))}
            label={label}
            description={description}
          />
        ))}
      </CardBody>
    </Card>
  )
}
