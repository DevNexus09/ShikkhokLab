import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { MIN_PASSWORD, emailError, newPasswordError } from '@/lib/validate'
import { requestPasswordReset, resetPassword } from '@/services/api'
import { FormError } from './FormError'
import { focusInvalid, useSubmit } from './useSubmit'

/** Asks for a reset link by email. */
export function ForgotPasswordForm({ onBack }: { onBack: () => void }) {
  const [email, setEmail] = useState('')
  const [invalid, setInvalid] = useState<string>()
  const [sent, setSent] = useState(false)
  const { busy, error, run } = useSubmit()

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const problem = emailError(email)
    setInvalid(problem)
    if (problem) return focusInvalid(e)
    void run(async () => {
      await requestPasswordReset(email.trim())
      setSent(true)
    })
  }

  return (
    <form noValidate onSubmit={onSubmit} className="space-y-5">
      {sent ? (
        <p role="status" className="rounded-lg bg-success-50 px-4 py-3 text-success-700">
          If {email} is the confirmed email of an account, a link is on its way. It works for 1
          hour. No email? Log in with a code by SMS instead.
        </p>
      ) : (
        <>
          <Input
            label="Email"
            type="email"
            autoComplete="email"
            autoFocus
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={invalid}
          />
          <FormError>{error}</FormError>
          <Button type="submit" loading={busy} className="w-full">
            {busy ? 'Sending…' : 'Email me a link'}
          </Button>
        </>
      )}
      <Button variant="ghost" className="w-full" onClick={onBack}>
        Back to log in
      </Button>
    </form>
  )
}

/** Opened from the emailed link, which carries the token. */
export function NewPasswordForm({ token, onDone }: { token: string; onDone: () => void }) {
  const [password, setPassword] = useState('')
  const [invalid, setInvalid] = useState<string>()
  const { busy, error, run } = useSubmit()

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const problem = newPasswordError(password)
    setInvalid(problem)
    if (problem) return focusInvalid(e)
    void run(async () => {
      await resetPassword(token, password)
      onDone()
    })
  }

  return (
    <form noValidate onSubmit={onSubmit} className="space-y-5">
      <Input
        label="New password"
        type="password"
        autoComplete="new-password"
        hint={`At least ${MIN_PASSWORD} characters.`}
        autoFocus
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        error={invalid}
      />
      <FormError>{error}</FormError>
      <Button type="submit" loading={busy} className="w-full">
        {busy ? 'Saving…' : 'Save new password'}
      </Button>
      <Button variant="ghost" className="w-full" onClick={onDone}>
        Back to log in
      </Button>
    </form>
  )
}
