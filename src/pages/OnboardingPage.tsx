import { ArrowLeft, ArrowRight, Check } from 'lucide-react'
import { useRef, useState } from 'react'
import { Logo } from '@/components/layout/Logo'
import { Button } from '@/components/ui/Button'
import { Stepper } from '@/components/ui/Stepper'
import { useRole } from '@/context/useRole'
import { AboutStep } from '@/features/onboarding/AboutStep'
import { ClassesStep } from '@/features/onboarding/ClassesStep'
import { FinishCelebration } from '@/features/onboarding/FinishCelebration'
import { TopicsStep } from '@/features/onboarding/TopicsStep'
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
    return d.role === 'newTeacher'
      ? 'Add a class, or tick "I don\'t have a class yet".'
      : 'Add at least one class.'
  if (step === 2 && d.topics.length === 0) return 'Choose at least one topic.'
}

export function OnboardingPage() {
  const { role, setRole } = useRole()
  const [step, setStep] = useState(0)
  const [done, setDone] = useState(false)
  const [showError, setShowError] = useState(false)
  const [draft, setDraft] = useState<OnboardingDraft>({
    role,
    school: '',
    years: role === 'newTeacher' ? '0' : '3-5',
    classes: [],
    noClassYet: false,
    topics: ['fractions'],
  })
  const headingRef = useRef<HTMLHeadingElement>(null)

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
    setRole(draft.role)
    setDone(true)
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
          </>
        )}
      </main>

      {!done && (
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
