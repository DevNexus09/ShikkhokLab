import { ArrowLeft, ArrowRight, Check } from 'lucide-react'
import { useRef, useState } from 'react'
import { Logo } from '@/components/layout/Logo'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/ErrorState'
import { Skeleton } from '@/components/ui/Skeleton'
import { Stepper } from '@/components/ui/Stepper'
import { useRole } from '@/context/useRole'
import { FormError } from '@/features/login/FormError'
import { useSubmit } from '@/features/login/useSubmit'
import { AboutStep } from '@/features/onboarding/AboutStep'
import { ClassesStep } from '@/features/onboarding/ClassesStep'
import { InvitationChoice } from '@/features/onboarding/InvitationChoice'
import { FinishCelebration } from '@/features/onboarding/FinishCelebration'
import { TopicsStep } from '@/features/onboarding/TopicsStep'
import { useAsync } from '@/lib/useAsync'
import { completeOnboarding, getMyInvites } from '@/services/api'
import type { OnboardingDraft } from '@/types'

const STEPS = ['About you', 'Your classes', 'Topics']
const INTROS = [
  'Tell us a little about yourself so we can set up your lab.',
  'Add the Class 6, 7 and 8 sections you teach. You can change these later.',
  'Pick the topics you want to diagnose and practise.',
]

function stepError(step: number, d: OnboardingDraft): string | undefined {
  if (step === 0 && !d.school.trim()) return 'Enter your school name.'
  if (step === 1 && d.classes.length === 0 && !d.noClassYet)
    return d.role !== 'teacher'
      ? 'Add a class, or tick "I don\'t have a class yet".'
      : 'Add at least one class.'
  if (step === 2 && d.topics.length === 0) return 'Choose at least one topic.'
}

export function OnboardingPage() {
  const { account, role, setAccount } = useRole()
  const [step, setStep] = useState(0)
  const [done, setDone] = useState(false)
  const [ownSchool, setOwnSchool] = useState(Boolean(account?.onboarded))
  const invites = useAsync(getMyInvites, 'my-invites')
  const choosing = !ownSchool && !done && (invites.loading || Boolean(invites.data?.length))
  const [showError, setShowError] = useState(false)
  const [draft, setDraft] = useState<OnboardingDraft>({
    role,
    school: account?.onboarded ? '' : (account?.school ?? ''),
    years: role === 'newTeacher' ? '0' : '3-5',
    classes: [],
    noClassYet: false,
    topics: ['fractions'],
    consentSignedBy: '',
  })
  const headingRef = useRef<HTMLHeadingElement>(null)

  const { busy, error: saveError, run } = useSubmit()
  const error = showError ? stepError(step, draft) : undefined
  const update = (patch: Partial<OnboardingDraft>) => setDraft((d) => ({ ...d, ...patch }))

  function go(next: number) {
    setShowError(false)
    setStep(next)
    requestAnimationFrame(() => headingRef.current?.focus())
  }

  function onNext() {
    if (stepError(step, draft)) return setShowError(true)
    if (step < STEPS.length - 1) return go(step + 1)
    void run(async () => {
      setAccount(await completeOnboarding(draft))
      setDone(true)
    })
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-line bg-white px-4 py-3 sm:px-8">
        <Logo />
      </header>

      <main
        id="main"
        tabIndex={-1}
        className="mx-auto w-full max-w-3xl outline-none flex-1 px-4 py-6 sm:px-8 sm:py-10"
      >
        {done ? (
          <FinishCelebration />
        ) : invites.error && !ownSchool ? (
          <ErrorState error={invites.error} onRetry={invites.reload} />
        ) : choosing ? (
          invites.data ? (
            <InvitationChoice
              invites={invites.data}
              onJoined={() => setDone(true)}
              onOwnSchool={() => setOwnSchool(true)}
            />
          ) : (
            <Skeleton className="h-64" />
          )
        ) : (
          <>
            <Stepper steps={STEPS} current={step} label="Onboarding progress" />
            <h1
              ref={headingRef}
              tabIndex={-1}
              className="mt-8 text-2xl font-bold tracking-tight sm:text-3xl"
            >
              {STEPS[step]}
            </h1>
            <p className="mt-1 mb-6 text-muted-600">{INTROS[step]}</p>
            {step === 0 && <AboutStep draft={draft} update={update} error={error} />}
            {step === 1 && <ClassesStep draft={draft} update={update} error={error} />}
            {step === 2 && <TopicsStep draft={draft} update={update} error={error} />}
            <div className="mt-6">
              <FormError>{saveError}</FormError>
            </div>
          </>
        )}
      </main>

      {!done && !choosing && (ownSchool || !invites.error) && (
        <footer className="sticky bottom-0 border-t border-line bg-white/95 px-4 py-3 backdrop-blur sm:static sm:border-0 sm:bg-transparent sm:pb-10">
          <div className="mx-auto flex max-w-3xl justify-between gap-3 sm:px-8">
            <Button
              variant="outline"
              onClick={() => go(step - 1)}
              disabled={step === 0}
              iconLeft={<ArrowLeft aria-hidden="true" />}
            >
              Back
            </Button>
            <Button
              onClick={onNext}
              loading={busy}
              iconRight={
                step === STEPS.length - 1 ? (
                  <Check aria-hidden="true" />
                ) : (
                  <ArrowRight aria-hidden="true" />
                )
              }
            >
              {step === STEPS.length - 1 ? 'Finish' : 'Next'}
            </Button>
          </div>
        </footer>
      )}
    </div>
  )
}
