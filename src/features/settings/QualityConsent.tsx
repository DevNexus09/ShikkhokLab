import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { agreeToQualityChecks, withdrawFromQualityChecks } from '@/services/api'
import type { Account } from '@/types'
import { useSaveAccount } from './useSaveAccount'

/** Optional, and separate from the consent for student data. Off until an admin records it. */
export function QualityConsent({ account }: { account: Account }) {
  const saveAccount = useSaveAccount()
  const [signedBy, setSignedBy] = useState('')
  const [busy, setBusy] = useState(false)
  const [asking, setAsking] = useState(false)
  const agreed = account.qualityConsentSignedBy
  if (!agreed && !account.isAdmin) return null

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    await saveAccount(agreeToQualityChecks(signedBy), 'Thank you. Consent recorded')
    setBusy(false)
  }

  async function withdraw() {
    setBusy(true)
    await saveAccount(withdrawFromQualityChecks(), 'Withdrawn. The kept answers are deleted')
    setBusy(false)
    setAsking(false)
  }

  return (
    <section className="space-y-3 border-t border-line pt-6">
      <h3 className="font-semibold">Help improve the reading (optional)</h3>
      <p className="text-sm text-muted-700">
        When a teacher corrects an unclear answer, we keep a picture of that one box and the
        corrected answer for up to a year, to check how well the app reads. We also compare the
        coach&apos;s marks with mentors&apos; marks on lessons they reviewed. Never a student&apos;s
        name or roll number. Everything works the same without it.
      </p>
      {agreed ? (
        <div className="flex flex-wrap items-center gap-3">
          <p className="min-w-0 flex-1 text-sm">Agreed by {agreed}.</p>
          {account.isAdmin && (
            <Button variant="outline" onClick={() => setAsking(true)}>
              Withdraw
            </Button>
          )}
        </div>
      ) : (
        <form onSubmit={(e) => void onSubmit(e)} className="space-y-3">
          <Input
            label="Who signed the quality-check consent form?"
            hint="This is a separate form from the one above. Keep the paper copy."
            required
            maxLength={120}
            autoComplete="off"
            value={signedBy}
            onChange={(e) => setSignedBy(e.target.value)}
          />
          <Button type="submit" variant="secondary" loading={busy}>
            Agree for our school
          </Button>
        </form>
      )}
      <Modal
        open={asking}
        onClose={() => setAsking(false)}
        title="Withdraw this consent?"
        description="Every answer box kept from your school is deleted now. This cannot be undone."
        footer={
          <Button variant="danger" loading={busy} onClick={() => void withdraw()}>
            Withdraw and delete
          </Button>
        }
      >
        <p>Your tests, results and lessons stay as they are.</p>
      </Modal>
    </section>
  )
}
