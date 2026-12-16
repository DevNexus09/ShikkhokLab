import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/Button'
import { Card, CardBody, CardHeader } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { FormError } from '@/features/login/FormError'
import { useSubmit } from '@/features/login/useSubmit'
import { unlockAdmin } from '@/services/api'

/** The second step for our own staff. Opens the console in this browser for 12 hours. */
export function StaffCode({ onOpened }: { onOpened: () => void }) {
  const [code, setCode] = useState('')
  const { busy, error, run } = useSubmit()

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    void run(async () => {
      await unlockAdmin(code)
      onOpened()
    })
  }

  return (
    <Card>
      <CardHeader
        title="Type your code"
        description="From the authenticator app on your phone. This stays open for 12 hours."
      />
      <CardBody>
        <form onSubmit={onSubmit} className="max-w-xs space-y-4">
          <Input
            label="6-digit code"
            required
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6}"
            maxLength={6}
            value={code}
            onChange={(e) => setCode(e.target.value)}
          />
          <FormError>{error}</FormError>
          <Button type="submit" loading={busy}>
            Open the console
          </Button>
        </form>
      </CardBody>
    </Card>
  )
}
