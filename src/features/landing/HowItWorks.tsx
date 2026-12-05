import {
  BookOpenText,
  Presentation,
  ScanSearch,
  Sparkles,
  TrendingUp,
  Users,
  type LucideIcon,
} from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { cn } from '@/lib/cn'
import { Reveal, Section } from './Section'

type Step = { title: string; text: string; ai: string; icon: LucideIcon; place: string }

// `place` is the step's cell in the 3x3 desktop loop, clockwise from the top.
const steps: Step[] = [
  {
    title: 'Check',
    text: 'Photograph a 10-question diagnostic. See which misconceptions your class holds, and who holds each one.',
    ai: 'Reads answer sheets',
    icon: ScanSearch,
    place: 'lg:col-start-2 lg:row-start-1',
  },
  {
    title: 'Practise',
    text: 'Rehearse the reteach with five simulated students who hold those exact misconceptions.',
    ai: 'Students and coach',
    icon: Presentation,
    place: 'lg:col-start-3 lg:row-start-2',
  },
  {
    title: 'Teach',
    text: 'Walk into class with a reteach pack: student groups, tasks and a board plan.',
    ai: 'Builds the pack',
    icon: Users,
    place: 'lg:col-start-2 lg:row-start-3',
  },
  {
    title: 'Prove',
    text: 'A 5-question re-check shows the before and after for every student.',
    ai: 'Marks the re-check',
    icon: TrendingUp,
    place: 'lg:col-start-1 lg:row-start-2',
  },
]

function StepCard({ step, index }: { step: Step; index: number }) {
  const Icon = step.icon
  return (
    <div className="relative rounded-2xl border border-line bg-white p-5 shadow-soft lg:text-center">
      <div className="flex items-center gap-3 lg:flex-col lg:gap-2">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary-600 text-white">
          <Icon aria-hidden="true" className="size-5" />
        </span>
        <h3 className="text-xl font-bold">
          <span className="sr-only">Step {index + 1}: </span>
          {step.title}
        </h3>
      </div>
      <p className="mt-2 text-muted-700">{step.text}</p>
      <Badge tone="accent" icon={<Sparkles aria-hidden="true" />} className="mt-3">
        AI inside: {step.ai}
      </Badge>
    </div>
  )
}

function Spine({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-full bg-chalk p-6 text-center text-chalk-text shadow-lift',
        className,
      )}
    >
      <BookOpenText aria-hidden="true" className="size-8 text-accent-400" />
      <p className="mt-2 font-display text-lg leading-tight font-bold">Shared Misconception Bank</p>
      <p className="mt-1 text-sm text-chalk-text/80">Every step reads from it and adds to it</p>
    </div>
  )
}

export function HowItWorks() {
  return (
    <Section
      id="how-it-works"
      eyebrow="How it works"
      title="One loop, from a wrong answer to a fixed idea."
      intro="Each step feeds the next, and every class adds to a shared bank of Bangladeshi classroom misconceptions."
    >
      <Reveal>
        <ol className="relative grid gap-6 lg:grid-cols-3 lg:grid-rows-[auto_auto_auto] lg:items-center lg:gap-x-10 lg:gap-y-6">
          {/* Desktop: a dashed clockwise loop behind the cards. */}
          <svg
            aria-hidden="true"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-[12%_14%] hidden h-[76%] w-[72%] text-primary-300 lg:block"
          >
            <ellipse
              cx="50"
              cy="50"
              rx="48"
              ry="46"
              fill="none"
              stroke="currentColor"
              strokeWidth="0.6"
              strokeDasharray="2 2"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          {/* Mobile and tablet: a vertical rail joining the steps. */}
          <span
            aria-hidden="true"
            className="absolute top-6 bottom-6 left-[2.6rem] w-0.5 bg-primary-200 lg:hidden"
          />
          {steps.map((step, i) => (
            <li key={step.title} className={cn('relative', step.place)}>
              <StepCard step={step} index={i} />
            </li>
          ))}
          <li className="hidden lg:col-start-2 lg:row-start-2 lg:flex lg:justify-center">
            <Spine className="size-60" />
          </li>
        </ol>
        <Spine className="mt-6 rounded-2xl lg:hidden" />
      </Reveal>
    </Section>
  )
}
