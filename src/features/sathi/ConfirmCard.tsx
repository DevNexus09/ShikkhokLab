import { CircleCheck, LoaderCircle } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { ButtonLink } from '@/components/ui/ButtonLink'
import { useLanguage } from '@/context/useLanguage'
import type { SathiConfirm } from '@/types'

type Phase = 'ask' | 'working' | 'done' | 'cancelled'

type ConfirmCardProps = { confirm: SathiConfirm; onGrow: () => void; onNavigate: () => void }

/** Sathi never acts on its own: the teacher confirms, then a short simulated "working" state. */
export function ConfirmCard({ confirm, onGrow, onNavigate }: ConfirmCardProps) {
  const { t } = useLanguage()
  const [phase, setPhase] = useState<Phase>('ask')

  useEffect(() => {
    if (phase !== 'working') return
    const id = window.setTimeout(() => setPhase('done'), 1600)
    return () => window.clearTimeout(id)
  }, [phase])
  useEffect(() => {
    onGrow()
  }, [phase, onGrow])

  return (
    <div role="status" className="rounded-xl border border-accent-300 bg-white p-3">
      {phase === 'ask' && (
        <>
          <p className="font-semibold">{confirm.prompt}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button size="sm" onClick={() => setPhase('working')}>
              {t('sathi.confirm')}
            </Button>
            <Button size="sm" variant="outline" onClick={() => setPhase('cancelled')}>
              {t('action.cancel')}
            </Button>
          </div>
        </>
      )}
      {phase === 'working' && (
        <p className="flex items-center gap-2 text-muted-700">
          <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
          {confirm.working}
        </p>
      )}
      {phase === 'done' && (
        <>
          <p className="flex items-center gap-2 font-semibold text-success-700">
            <CircleCheck aria-hidden="true" className="size-5 shrink-0" />
            {confirm.done}
          </p>
          <ButtonLink
            to={confirm.action.to}
            state={confirm.action.state}
            onClick={onNavigate}
            size="sm"
            className="mt-3"
          >
            {confirm.action.label}
          </ButtonLink>
        </>
      )}
      {phase === 'cancelled' && <p className="text-muted-700">{t('sathi.cancelled')}</p>}
    </div>
  )
}
