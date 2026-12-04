import { Check, GraduationCap, School, UserRound, type LucideIcon } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { Reveal, Section } from './Section'

const audiences: { title: string; text: string; points: string[]; icon: LucideIcon }[] = [
  {
    title: 'Working teachers',
    text: 'Large classes, no time, no feedback.',
    points: [
      'See your class’s misconceptions in minutes',
      'Rehearse tomorrow’s lesson tonight',
      'Show the improvement',
    ],
    icon: UserRound,
  },
  {
    title: 'New teachers and B.Ed students',
    text: 'No class yet, but a classroom is coming.',
    points: [
      'Practise with simulated students',
      'Learn the common mistakes before you meet them',
      'Build a record of practice',
    ],
    icon: GraduationCap,
  },
  {
    title: 'School leaders and colleges',
    text: 'Proof that training changes classrooms.',
    points: [
      'Misconception rates across sections',
      'Mentor reviews across the staff',
      'Evidence for inspectors and funders',
    ],
    icon: School,
  },
]

export function Audience() {
  return (
    <Section
      id="for-schools"
      eyebrow="Who it’s for"
      title="Built for the people who teach, and the people who train them."
      className="bg-surface-sunken"
    >
      <ul className="grid gap-5 lg:grid-cols-3">
        {audiences.map(({ title, text, points, icon: Icon }, i) => (
          <li key={title}>
            <Reveal className="h-full" delay={i}>
              <Card className="h-full p-6 sm:p-7">
                <Icon aria-hidden="true" className="size-8 text-accent-600" />
                <h3 className="mt-4 text-xl font-bold">{title}</h3>
                <p className="mt-1 text-muted-700">{text}</p>
                <ul className="mt-5 space-y-2.5">
                  {points.map((point) => (
                    <li key={point} className="flex gap-2.5">
                      <Check
                        aria-hidden="true"
                        className="mt-0.5 size-5 shrink-0 text-primary-600"
                      />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </Card>
            </Reveal>
          </li>
        ))}
      </ul>
    </Section>
  )
}
