import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { useRole } from '@/context/useRole'
import { MIN_PASSWORD, emailError, newPasswordError, phoneError } from '@/lib/validate'
import { signup } from '@/services/api'
import type { Role, SignupValues } from '@/types'
import { CodeStep } from './CodeStep'
import { FormError } from './FormError'
import { ROLE_OPTIONS } from './roleOptions'
import { focusInvalid, useSubmit } from './useSubmit'

type TextField = Exclude<keyof SignupValues, 'role'>
type Errors = Partial<Record<TextField, string>>

function validate(v: SignupValues): Errors {
  return {
    name: v.name.trim() ? undefined : 'Enter your full name.',
    email: emailError(v.email),
    phone: phoneError(v.phone),
    school: v.school.trim() ? undefined : 'Enter your school name.',
    password: newPasswordError(v.password),
  }
}

export function SignupForm() {
  const navigate = useNavigate()
  const { setAccount } = useRole()
  const [values, setValues] = useState<SignupValues>({
    name: '',
    email: '',
    phone: '',
    school: '',
    role: 'teacher',
    password: '',
  })
  const [errors, setErrors] = useState<Errors>({})
  const [challengeId, setChallengeId] = useState<string>()
  const { busy, error, run } = useSubmit()

  if (challengeId)
    return (
      <CodeStep
        phone={values.phone}
        challengeId={challengeId}
        onVerified={(account) => {
          setAccount(account)
          navigate('/onboarding', { replace: true })
        }}
        onBack={() => setChallengeId(undefined)}
      />
    )

  const field = (key: TextField) => ({
    value: values[key],
    onChange: (e: { target: { value: string } }) =>
      setValues((v) => ({ ...v, [key]: e.target.value })),
    error: errors[key],
  })

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const next = validate(values)
    setErrors(next)
    if (Object.values(next).some(Boolean)) return focusInvalid(e)
    void run(async () =>
      setChallengeId((await signup({ ...values, email: values.email.trim() })).challengeId),
    )
  }

  return (
    <form noValidate onSubmit={onSubmit} className="space-y-5">
      <Input label="Full name" autoComplete="name" {...field('name')} />
      <Input label="Email" type="email" autoComplete="email" {...field('email')} />
      <Input
        label="Mobile number"
        type="tel"
        autoComplete="tel"
        placeholder="01XXXXXXXXX"
        hint="We text you a code to check it is yours."
        {...field('phone')}
      />
      <Input label="School" autoComplete="organization" {...field('school')} />
      <Select
        label="I am a"
        value={values.role}
        onChange={(e) => setValues((v) => ({ ...v, role: e.target.value as Role }))}
      >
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
        hint={`At least ${MIN_PASSWORD} characters.`}
        {...field('password')}
      />
      <p className="text-sm text-muted-700">
        What we keep, and who sees it:{' '}
        <Link to="/privacy" className="font-semibold text-primary-700 underline">
          privacy notice
        </Link>
        .
      </p>
      <FormError>{error}</FormError>
      <Button type="submit" loading={busy} className="w-full">
        {busy ? 'Sending the code…' : 'Create account'}
      </Button>
    </form>
  )
}
