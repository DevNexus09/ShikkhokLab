import { useState, type FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useSession } from '@/components/layout/useSession'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { useToast } from '@/context/useToast'
import { emailError } from '@/lib/validate'
import { DEMO_LOGIN, login } from '@/services/api'
import { FormError } from './FormError'
import { GoogleButton } from './GoogleButton'
import { ForgotPasswordForm, NewPasswordForm } from './PasswordResetForms'
import { PhoneForm } from './PhoneForm'
import { focusInvalid, useSubmit } from './useSubmit'

type Errors = { email?: string; password?: string }

export function LoginForm() {
  const { signedIn } = useSession()
  const { toast } = useToast()
  const { hash } = useLocation()
  const navigate = useNavigate()
  const [mode, setMode] = useState<'password' | 'phone' | 'forgot'>('password')
  const backToPassword = () => setMode('password')
  const resetToken = new URLSearchParams(hash.slice(1)).get('reset')

  if (resetToken)
    return (
      <NewPasswordForm
        token={resetToken}
        onDone={() => {
          toast({ tone: 'info', title: 'Log in with your new password' })
          navigate('/login', { replace: true })
        }}
      />
    )
  if (mode === 'phone') return <PhoneForm onSignedIn={signedIn} onBack={backToPassword} />
  if (mode === 'forgot') return <ForgotPasswordForm onBack={backToPassword} />
  return (
    <div className="space-y-5">
      <PasswordForm onForgot={() => setMode('forgot')} />
      <div className="flex items-center gap-3 text-sm text-muted-600" aria-hidden="true">
        <span className="h-px flex-1 bg-line" />
        or
        <span className="h-px flex-1 bg-line" />
      </div>
      <Button variant="outline" className="w-full" onClick={() => setMode('phone')}>
        Log in with a code by SMS
      </Button>
      {DEMO_LOGIN && <GoogleButton />}
    </div>
  )
}

function PasswordForm({ onForgot }: { onForgot: () => void }) {
  const { signedIn } = useSession()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<Errors>({})
  const { busy, error, run } = useSubmit()

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const next: Errors = {
      email: emailError(email),
      password: password ? undefined : 'Enter your password.',
    }
    setErrors(next)
    if (next.email || next.password) return focusInvalid(e)
    void run(async () => signedIn(await login(email.trim(), password)))
  }

  return (
    <form noValidate onSubmit={onSubmit} className="space-y-5">
      <Input
        label="Email"
        type="email"
        autoComplete="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        error={errors.email}
      />
      <Input
        label="Password"
        type="password"
        autoComplete="current-password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        error={errors.password}
      />
      <button
        type="button"
        onClick={onForgot}
        className="-my-2 min-h-11 text-sm font-semibold text-primary-700 underline-offset-4 hover:underline"
      >
        Forgot your password?
      </button>
      <FormError>{error}</FormError>
      <Button type="submit" loading={busy} className="w-full">
        {busy ? 'Logging in…' : 'Log in'}
      </Button>
    </form>
  )
}
