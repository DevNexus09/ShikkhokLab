import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { useRole } from '@/context/useRole'
import type { Role } from '@/types'

const ROLE_OPTIONS: { value: Role; label: string }[] = [
  { value: 'teacher', label: 'Working teacher' },
  { value: 'newTeacher', label: 'New teacher / B.Ed student' },
  { value: 'mentor', label: 'Mentor' },
  { value: 'principal', label: 'Principal' },
]

type Values = { name: string; email: string; school: string; password: string }
type Errors = Partial<Record<keyof Values, string>>

function validate(v: Values): Errors {
  const errors: Errors = {}
  if (!v.name.trim()) errors.name = 'Enter your full name.'
  if (!v.email.trim()) errors.email = 'Enter your email address.'
  else if (!/^\S+@\S+\.\S+$/.test(v.email))
    errors.email = 'Enter a valid email, like name@school.edu.bd.'
  if (!v.school.trim()) errors.school = 'Enter your school name.'
  if (v.password.length < 6) errors.password = 'Password must be at least 6 characters.'
  return errors
}

export function SignupForm() {
  const navigate = useNavigate()
  const { setRole } = useRole()
  const [values, setValues] = useState<Values>({ name: '', email: '', school: '', password: '' })
  const [role, setRoleChoice] = useState<Role>('teacher')
  const [errors, setErrors] = useState<Errors>({})
  const [loading, setLoading] = useState(false)

  const field = (key: keyof Values) => ({
    value: values[key],
    onChange: (e: { target: { value: string } }) =>
      setValues((v) => ({ ...v, [key]: e.target.value })),
    error: errors[key],
  })

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const next = validate(values)
    setErrors(next)
    if (Object.keys(next).length) {
      e.currentTarget.querySelector<HTMLInputElement>('[aria-invalid="true"]')?.focus()
      return
    }
    setLoading(true)
    // No real account is created: nothing is saved or sent anywhere.
    setTimeout(() => {
      setRole(role)
      navigate('/onboarding')
    }, 800)
  }

  return (
    <form noValidate onSubmit={onSubmit} className="space-y-5">
      <Input label="Full name" autoComplete="name" {...field('name')} />
      <Input label="Email" type="email" autoComplete="email" {...field('email')} />
      <Input label="School" autoComplete="organization" {...field('school')} />
      <Select label="I am a" value={role} onChange={(e) => setRoleChoice(e.target.value as Role)}>
        {ROLE_OPTIONS.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </Select>
      <Input
        label="Password"
        type="password"
        autoComplete="new-password"
        hint="At least 6 characters."
        {...field('password')}
      />
      <Button type="submit" loading={loading} className="w-full">
        {loading ? 'Creating account…' : 'Create account'}
      </Button>
    </form>
  )
}
