import { ShieldCheck } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { recordConsent, uploadConsentForm } from '@/services/api'
import type { Account } from '@/types'
import { useSaveAccount } from './useSaveAccount'

/** The school's signed permission to hold student data. Names cannot be added without it. */
export function ConsentForm({ account }: { account: Account }) {
  const saveAccount = useSaveAccount()
  const [signedBy, setSignedBy] = useState('')
  const [busy, setBusy] = useState(false)
  const [scan, setScan] = useState<File>()

  if (account.consentSignedBy)
    return (
      <p className="flex items-start gap-2 text-sm text-muted-700">
        <ShieldCheck aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-success-700" />
        School consent form signed by {account.consentSignedBy}.
      </p>
    )
  if (!account.isAdmin)
    return (
      <p className="text-sm text-muted-700">
        Your school admin has not recorded the signed consent form yet.
      </p>
    )

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    const save = async () =>
      recordConsent(signedBy, scan ? await uploadConsentForm(scan) : undefined)
    await saveAccount(save(), 'Consent recorded')
    setBusy(false)
  }

  return (
    <form onSubmit={(e) => void onSubmit(e)} className="space-y-3">
      <Input
        label="Who signed your school's consent form?"
        hint="The head teacher signs it before any student names are added. Keep the paper copy."
        required
        maxLength={120}
        autoComplete="off"
        value={signedBy}
        onChange={(e) => setSignedBy(e.target.value)}
      />
      <Input
        label="Scan or photo of the signed form (optional)"
        type="file"
        accept="application/pdf,image/jpeg,image/png"
        hint="PDF, JPG or PNG, up to 8 MB."
        onChange={(e) => setScan(e.target.files?.[0])}
        className="py-2"
      />
      <Button type="submit" variant="secondary" loading={busy}>
        Record consent
      </Button>
    </form>
  )
}
