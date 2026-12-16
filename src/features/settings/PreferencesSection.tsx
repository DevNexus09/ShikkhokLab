import { Keyboard, Mic } from 'lucide-react'
import { Card, CardBody, CardHeader } from '@/components/ui/Card'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { Switch } from '@/components/ui/Switch'
import { useLanguage } from '@/context/useLanguage'
import type { Lang, Preferences } from '@/types'
import { usePreferences } from './useSaveAccount'

export function PreferencesSection() {
  const { lang, setLang } = useLanguage()
  const { preferences, set } = usePreferences()
  if (!preferences) return null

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
          value={preferences.practiceMode}
          onChange={(practiceMode) => void set({ practiceMode })}
          options={[
            { value: 'voice', label: 'Voice', icon: <Mic aria-hidden="true" /> },
            { value: 'text', label: 'Text', icon: <Keyboard aria-hidden="true" /> },
          ]}
        />
      </CardBody>
    </Card>
  )
}

type NotificationKey = Extract<keyof Preferences, `notify${string}`>

const NOTIFICATIONS: [NotificationKey, string, string][] = [
  ['notifyMentor', 'Mentor comments', 'When a mentor reviews a session you shared.'],
  [
    'notifyRecheck',
    'Re-check reminders',
    'Two weeks after a reteach, remind me to run the re-check.',
  ],
  ['notifyWeekly', 'Weekly summary', 'A short Sunday-morning report on your classes.'],
  ['notifySms', 'SMS as well as in-app', 'Send the alerts above to my phone too.'],
]

export function NotificationsSection() {
  const { preferences, set } = usePreferences()
  if (!preferences) return null
  return (
    <Card id="notifications">
      <CardHeader title="Notifications" description="Choose what we tell you about." />
      <CardBody className="divide-y divide-line py-1">
        {NOTIFICATIONS.map(([key, label, description]) => (
          <Switch
            key={key}
            className="py-3"
            checked={preferences[key]}
            onCheckedChange={(on) => void set({ [key]: on })}
            label={label}
            description={description}
          />
        ))}
      </CardBody>
    </Card>
  )
}
