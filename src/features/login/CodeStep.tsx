import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { DEMO_CODE, verifyCode } from '@/services/api'
import type { Account } from '@/types'
import { FormError } from './FormError'
import { focusInvalid, useSubmit } from './useSubmit'

type CodeStepProps = {
  phone: string
  challengeId: string
  onVerified: (account: Account) => void
  /** Goes back to the form before, where the number can be changed and a new code asked for. */
  onBack: () => void
}

export function CodeStep({ phone, challengeId, onVerified, onBack }: CodeStepProps) {
  const [code, setCode] = useState('')
  const [invalid, setInvalid] = useState<string>()
  const { busy, error, run } = useSubmit()

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const ok = /^\d{6}$/.test(code)
    setInvalid(ok ? undefined : 'Enter the 6 digits from the SMS.')
    if (!ok) return focusInvalid(e)
    void run(async () => onVerified(await verifyCode(challengeId, code)))
  }

  return (
    <form noValidate onSubmit={onSubmit} className="space-y-5">
      <p role="status" className="text-muted-700">
        If {phone} can be used here, we have sent it a 6-digit code. It works for 5 minutes.
      </p>
      <Input
        label="Code from the SMS"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={6}
        autoFocus
        value={code}
        onChange={(e) => setCode(e.target.value.trim())}
        error={invalid}
        hint={DEMO_CODE && `Demo: no SMS is sent. Use ${DEMO_CODE}.`}
      />
      <FormError>{error}</FormError>
      <Button type="submit" loading={busy} className="w-full">
        {busy ? 'Checking…' : 'Continue'}
      </Button>
      <Button variant="ghost" className="w-full" onClick={onBack}>
        Change number or get a new code
      </Button>
    </form>
  )
}
