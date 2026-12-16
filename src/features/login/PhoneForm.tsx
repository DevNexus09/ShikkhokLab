import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { phoneError } from '@/lib/validate'
import { requestLoginCode } from '@/services/api'
import type { Account } from '@/types'
import { CodeStep } from './CodeStep'
import { FormError } from './FormError'
import { focusInvalid, useSubmit } from './useSubmit'

type PhoneFormProps = { onSignedIn: (account: Account) => void; onBack: () => void }

/** Log in with a code sent by SMS instead of a password. */
export function PhoneForm({ onSignedIn, onBack }: PhoneFormProps) {
  const [phone, setPhone] = useState('')
  const [invalid, setInvalid] = useState<string>()
  const [challengeId, setChallengeId] = useState<string>()
  const { busy, error, run } = useSubmit()

  if (challengeId)
    return (
      <CodeStep
        phone={phone}
        challengeId={challengeId}
        onVerified={onSignedIn}
        onBack={() => setChallengeId(undefined)}
      />
    )

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const problem = phoneError(phone)
    setInvalid(problem)
    if (problem) return focusInvalid(e)
    void run(async () => setChallengeId((await requestLoginCode(phone)).challengeId))
  }

  return (
    <form noValidate onSubmit={onSubmit} className="space-y-5">
      <Input
        label="Mobile number"
        type="tel"
        autoComplete="tel"
        placeholder="01XXXXXXXXX"
        autoFocus
        value={phone}
        onChange={(e) => setPhone(e.target.value)}
        error={invalid}
      />
      <FormError>{error}</FormError>
      <Button type="submit" loading={busy} className="w-full">
        {busy ? 'Sending…' : 'Send me a code'}
      </Button>
      <Button variant="ghost" className="w-full" onClick={onBack}>
        Use my password instead
      </Button>
    </form>
  )
}
