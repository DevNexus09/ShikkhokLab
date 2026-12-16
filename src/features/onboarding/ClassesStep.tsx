import { X } from 'lucide-react'
import { Checkbox } from '@/components/ui/Checkbox'
import { Input } from '@/components/ui/Input'
import { AddClassForm } from './AddClassForm'
import type { StepProps } from './AboutStep'

export function ClassesStep({ draft, update, error }: StepProps) {
  return (
    <div className="space-y-6">
      <AddClassForm
        disabled={draft.noClassYet}
        onAdd={(added) => {
          const id = `${added.classLevel}${added.section}`
          if (draft.classes.some((c) => c.id === id)) return `Class ${id} is already added.`
          update({ classes: [...draft.classes, { id, ...added }], noClassYet: false })
        }}
      />

      <div>
        <h2 className="text-sm font-semibold">Your classes</h2>
        {draft.classes.length === 0 ? (
          <p className="mt-2 text-sm text-muted-600">No classes added yet.</p>
        ) : (
          <ul className="mt-3 flex flex-wrap gap-2">
            {draft.classes.map((c) => (
              <li
                key={c.id}
                className="flex items-center gap-1 rounded-full bg-primary-50 py-1 pr-1 pl-4 text-sm font-medium text-primary-800"
              >
                Class {c.id} · {c.students} students
                <button
                  type="button"
                  aria-label={`Remove Class ${c.id}`}
                  onClick={() => update({ classes: draft.classes.filter((x) => x.id !== c.id) })}
                  className="flex size-11 items-center justify-center rounded-full hover:bg-primary-100 sm:size-8"
                >
                  <X aria-hidden="true" className="size-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {draft.role !== 'teacher' && (
        <Checkbox
          label="I don't have a class yet"
          description="You can practise with simulated students and add a class later."
          checked={draft.noClassYet}
          onChange={(e) => update({ noClassYet: e.target.checked })}
        />
      )}

      <Input
        label="Who signed your school's consent form? (optional)"
        hint="Needed before you add student names. You can do this later in Settings."
        autoComplete="off"
        value={draft.consentSignedBy}
        onChange={(e) => update({ consentSignedBy: e.target.value })}
      />

      {error && (
        <p role="alert" className="text-sm font-medium text-danger-700">
          {error}
        </p>
      )}
    </div>
  )
}
