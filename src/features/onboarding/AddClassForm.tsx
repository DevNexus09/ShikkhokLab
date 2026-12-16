import { Plus } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import type { NewSection } from '@/types'

const LEVELS = ['6', '7', '8']
const SECTIONS = ['A', 'B', 'C', 'D', 'E']

type AddClassFormProps = {
  /** Returns a message to show when the class cannot be added. */
  onAdd: (section: NewSection) => string | undefined | Promise<string | undefined>
  disabled?: boolean
}

export function AddClassForm({ onAdd, disabled }: AddClassFormProps) {
  const [level, setLevel] = useState('7')
  const [section, setSection] = useState('A')
  const [students, setStudents] = useState('40')
  const [addError, setAddError] = useState<string>()

  async function add(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const n = Number(students)
    setAddError(
      !Number.isInteger(n) || n < 1 || n > 150
        ? 'Enter a number of students from 1 to 150.'
        : await onAdd({ classLevel: Number(level), section, students: n }),
    )
  }

  return (
    <form
      onSubmit={(e) => void add(e)}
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
  )
}
