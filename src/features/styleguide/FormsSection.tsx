import { useState } from 'react'
import { Checkbox } from '@/components/ui/Checkbox'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { Switch } from '@/components/ui/Switch'
import { Textarea } from '@/components/ui/Textarea'
import { Demo, Section } from './Section'

export function FormsSection() {
  const [voice, setVoice] = useState(true)
  const [share, setShare] = useState(false)
  return (
    <Section
      id="forms"
      title="Form controls"
      description="Every field has a visible label, hint and error wiring."
    >
      <Demo label="Text fields" className="grid gap-5 sm:grid-cols-2">
        <Input label="School name" placeholder="e.g. Motijheel Govt. Boys' High School" />
        <Input
          label="Number of students"
          type="number"
          inputMode="numeric"
          defaultValue={40}
          hint="As on the attendance register."
        />
        <Input
          label="Teacher ID"
          defaultValue="T-04"
          error="This ID is already used in your school."
        />
        <Input label="District" defaultValue="Dhaka" disabled />
      </Demo>
      <Demo label="Textarea and select" className="grid gap-5 sm:grid-cols-2">
        <Textarea
          label="Note for your mentor"
          placeholder="What should they look for in this replay?"
          hint="Optional."
        />
        <div className="space-y-5">
          <Select label="Class" defaultValue="7b">
            <option value="7a">Class 7 · Section A</option>
            <option value="7b">Class 7 · Section B</option>
            <option value="7c">Class 7 · Section C</option>
          </Select>
          <Select label="Topic" defaultValue="" error="Pick a topic to continue.">
            <option value="" disabled>
              Choose a topic
            </option>
            <option>Fractions</option>
            <option>Decimals</option>
            <option>Ratio</option>
          </Select>
        </div>
      </Demo>
      <Demo label="Checkboxes" className="block">
        <Checkbox
          label="Fractions"
          description="Comparing, adding and equivalent fractions."
          defaultChecked
        />
        <Checkbox label="Decimals" />
        <Checkbox label="Ratio" disabled description="Coming in term 2." />
      </Demo>
      <Demo label="Switches" className="block max-w-md divide-y divide-line">
        <Switch
          checked={voice}
          onCheckedChange={setVoice}
          label="Practise by voice"
          description="Speak in Bangla to the simulated class."
        />
        <Switch checked={share} onCheckedChange={setShare} label="Share replays with my mentor" />
        <Switch
          checked={false}
          onCheckedChange={() => undefined}
          label="Principal can see my sessions"
          disabled
        />
      </Demo>
    </Section>
  )
}
