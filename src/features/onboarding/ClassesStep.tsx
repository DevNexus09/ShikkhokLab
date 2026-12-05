import { Plus, X } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/Button'
import { Checkbox } from '@/components/ui/Checkbox'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import type { StepProps } from './AboutStep'

const LEVELS = ['6', '7', '8']
const SECTIONS = ['A', 'B', 'C', 'D', 'E']

export function ClassesStep({ draft, update, error }: StepProps) {
  const [level, setLevel] = useState('7')
  const [section, setSection] = useState('A')
  const [students, setStudents] = useState('40')
  const [addError, setAddError] = useState<string>()

  function add(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const n = Number(students)
    if (!Number.isInteger(n) || n < 1 || n > 150) {
      setAddError('Enter a number of students from 1 to 150.')
      return
    }
    const id = `${level}${section}`
    if (draft.classes.some((c) => c.id === id)) {
      setAddError(`Class ${id} is already added.`)
      return
    }
    setAddError(undefined)
    update({
      classes: [...draft.classes, { id, classLevel: Number(level), section, students: n }],
      noClassYet: false,
    })
  }

  const disabled = draft.noClassYet

  return (
    <div className="space-y-6">
      <form
        onSubmit={add}
        noValidate
        className="grid grid-cols-2 gap-4 sm:grid-cols-[1fr_1fr_1fr_auto] sm:items-start"
      >
        <Select
          label="Class"
          value={level}
          onChange={(e) => setLevel(e.target.value)}
          disabled={disabled}
        >
          {LEVELS.map((l) => (
            <option key={l} value={l}>
              Class {l}
            </option>
          ))}
        </Select>
        <Select
          label="Section"
          value={section}
          onChange={(e) => setSection(e.target.value)}
          disabled={disabled}
        >
          {SECTIONS.map((s) => (
            <option key={s} value={s}>
              Section {s}
            </option>
          ))}
        </Select>
        <div className="col-span-2 sm:col-span-1">
          <Input
            label="Number of students"
            type="number"
            inputMode="numeric"
            min={1}
            max={150}
            value={students}
            onChange={(e) => setStudents(e.target.value)}
            error={addError}
            disabled={disabled}
          />
        </div>
        <Button
          type="submit"
          variant="secondary"
          iconLeft={<Plus aria-hidden="true" />}
          disabled={disabled}
          className="col-span-2 sm:col-span-1 sm:mt-7"
        >
          Add class
        </Button>
      </form>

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

      {draft.role === 'newTeacher' && (
        <Checkbox
          label="I don't have a class yet"
          description="You can practise with simulated students and add a class later."
          checked={draft.noClassYet}
          onChange={(e) => update({ noClassYet: e.target.checked })}
        />
      )}

      {error && (
        <p role="alert" className="text-sm font-medium text-danger-700">
          {error}
        </p>
      )}
    </div>
  )
}
