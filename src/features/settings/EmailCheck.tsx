import { useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { useRole } from '@/context/useRole'
import { useToast } from '@/context/useToast'
import { messageOf } from '@/lib/validate'
import { sendEmailCheck, verifyEmail } from '@/services/api'
import { useSaveAccount } from './useSaveAccount'

/** Confirms the email from the emailed link (/app/settings#verify=...), or sends the link again. */
export function EmailCheck() {
  const { account } = useRole()
  const { toast } = useToast()
  const { hash } = useLocation()
  const navigate = useNavigate()
  const saveAccount = useSaveAccount()
  const token = new URLSearchParams(hash.slice(1)).get('verify')

  useEffect(() => {
    if (!token) return
    navigate('/app/settings', { replace: true }) // so a reload does not send the token again
    void saveAccount(verifyEmail(token), 'Email confirmed')
    // Runs once per link; the other values are new functions on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token])

  if (!account?.email || account.emailVerified) return null

  async function send() {
    try {
      await sendEmailCheck()
      toast({
        title: 'Link sent',
        description: 'Open it while you are logged in.',
        tone: 'success',
      })
    } catch (e) {
      toast({ title: 'Not sent', description: messageOf(e), tone: 'error' })
    }
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-700">
        Confirm {account.email} so you can use it to set a new password. We sent you a link.
      </p>
      <Button variant="outline" onClick={() => void send()}>
        Send the link again
      </Button>
    </div>
  )
}
