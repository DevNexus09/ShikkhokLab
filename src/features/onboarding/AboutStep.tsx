import { BookOpenCheck, GraduationCap, School, UserRoundCheck } from 'lucide-react'
import type { ReactNode } from 'react'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import type { OnboardingDraft, Role } from '@/types'
import { choiceCard } from './choiceCard'

const ROLE_OPTIONS: { role: Role; label: string; desc: string; icon: ReactNode }[] = [
  { role: 'teacher', label: 'Working teacher', desc: 'I teach a class now', icon: <School /> },
  {
    role: 'newTeacher',
    label: 'New teacher / B.Ed',
    desc: 'Training or just starting',
    icon: <GraduationCap />,
  },
  { role: 'mentor', label: 'Mentor', desc: 'I review other teachers', icon: <UserRoundCheck /> },
  { role: 'principal', label: 'Principal', desc: 'I lead a school', icon: <BookOpenCheck /> },
]

type StepProps = {
  draft: OnboardingDraft
  update: (patch: Partial<OnboardingDraft>) => void
  error?: string
}

export function AboutStep({ draft, update, error }: StepProps) {
  return (
    <div className="space-y-6">
      <fieldset>
        <legend className="mb-3 text-sm font-semibold">Your role</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {ROLE_OPTIONS.map((o) => (
            <label key={o.role} className={choiceCard}>
              <input
                type="radio"
                name="role"
                value={o.role}
                checked={draft.role === o.role}
                onChange={() => update({ role: o.role })}
                className="sr-only"
              />
              <span aria-hidden="true" className="text-primary-700 [&>svg]:size-6">
                {o.icon}
              </span>
              <span>
                <span className="block font-semibold">{o.label}</span>
                <span className="block text-sm text-muted-600">{o.desc}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <Input
        label="School name"
        placeholder="e.g. Motijheel Govt. Boys' High School"
        autoComplete="organization"
        value={draft.school}
        onChange={(e) => update({ school: e.target.value })}
        error={error}
      />

      <Select
        label="Years of teaching"
        value={draft.years}
        onChange={(e) => update({ years: e.target.value })}
      >
        <option value="0">Not yet / still training</option>
        <option value="1-2">1 to 2 years</option>
        <option value="3-5">3 to 5 years</option>
        <option value="6-10">6 to 10 years</option>
        <option value="10+">More than 10 years</option>
      </Select>
    </div>
  )
}

export type { StepProps }
