import { Card } from '@/components/ui/Card'
import { Reveal, Section } from './Section'

const goals = [
  {
    code: '4.c',
    title: 'More qualified teachers',
    text: 'Increase the supply of trained teachers.',
    measure:
      'Coach rubric scores across a teacher’s practice sessions (for example 2.0 → 4.4), plus hours of rehearsal before meeting a real class.',
  },
  {
    code: '4.1',
    title: 'Real learning outcomes',
    text: 'Every child reaches minimum proficiency in maths.',
    measure:
      'The share of students holding each misconception before and after reteaching (for example 14 → 4 of 40 on one fractions misconception).',
  },
]

export function Sdg() {
  return (
    <Section
      id="impact"
      eyebrow="Impact"
      title="Measured against UN Sustainable Development Goal 4."
      className="bg-surface-sunken"
    >
      <ul className="grid gap-5 md:grid-cols-2">
        {goals.map((goal, i) => (
          <li key={goal.code}>
            <Reveal className="h-full" delay={i}>
              <Card className="flex h-full flex-col gap-5 p-6 sm:flex-row sm:p-7">
                <span className="flex size-20 shrink-0 flex-col items-center justify-center rounded-xl bg-danger-700 font-display text-white">
                  <span className="text-xs font-semibold tracking-wider">SDG</span>
                  <span className="text-2xl leading-none font-bold">{goal.code}</span>
                </span>
                <div>
                  <h3 className="text-xl font-bold">{goal.title}</h3>
                  <p className="mt-1 text-muted-700">{goal.text}</p>
                  <p className="mt-4 text-sm font-semibold tracking-wide text-muted-600 uppercase">
                    How we measure it
                  </p>
                  <p className="mt-1">{goal.measure}</p>
                </div>
              </Card>
            </Reveal>
          </li>
        ))}
      </ul>
    </Section>
  )
}
