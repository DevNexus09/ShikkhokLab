import { CircleCheck, LoaderCircle } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { ButtonLink } from '@/components/ui/ButtonLink'
import { useLanguage } from '@/context/useLanguage'
import { messageOf } from '@/lib/validate'
import { createReCheck, generateReteachPack, shareSessionWithMentor } from '@/services/api'
import type { SathiConfirm, SathiRun } from '@/types'

type Phase = 'ask' | 'working' | 'done' | 'cancelled'

type ConfirmCardProps = { confirm: SathiConfirm; onGrow: () => void; onNavigate: () => void }

const SIMULATED_MS = 1600

/** Only ever called by the teacher's tap on Confirm. In the sample school nothing is really done. */
async function perform(run: SathiRun | undefined): Promise<void> {
  if (!run) await new Promise((resolve) => window.setTimeout(resolve, SIMULATED_MS))
  else if (run.task === 'share_session') await shareSessionWithMentor(run.id)
  else if (run.task === 'create_recheck') await createReCheck(run.id)
  else await generateReteachPack(run.id)
}

/** Sathi never acts on its own: the teacher confirms first. */
export function ConfirmCard({ confirm, onGrow, onNavigate }: ConfirmCardProps) {
  const { t } = useLanguage()
  const [phase, setPhase] = useState<Phase>('ask')

  const [problem, setProblem] = useState<string>()

  async function confirmed() {
    setProblem(undefined)
    setPhase('working')
    try {
      await perform(confirm.run)
      setPhase('done')
    } catch (e) {
      setProblem(messageOf(e))
      setPhase('ask')
    }
  }
  useEffect(() => {
    onGrow()
  }, [phase, onGrow])

  return (
    <div role="status" className="rounded-xl border border-accent-300 bg-white p-3">
      {phase === 'ask' && (
        <>
          <p className="font-semibold">{confirm.prompt}</p>
          {problem && <p className="mt-1 text-sm text-danger-700">{problem}</p>}
          <div className="mt-3 flex flex-wrap gap-2">
            <Button size="sm" onClick={() => void confirmed()}>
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
