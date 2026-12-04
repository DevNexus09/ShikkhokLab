import { Card } from '@/components/ui/Card'
import { Reveal, Section } from './Section'

const stats = [
  { value: '78,000', label: 'vacant teacher posts being filled', source: 'bdnews24' },
  { value: '28%', label: 'of secondary teachers are untrained', source: 'Bonik Barta' },
  { value: '91%', label: 'of Grade 5 students at novice level in maths', source: 'Dhaka Tribune' },
  { value: '2026', label: 'HSC pass rate, the lowest in 22 years', source: 'Prothom Alo' },
]

export function ProblemStrip() {
  return (
    <Section
      id="problem"
      eyebrow="The problem"
      title="New teachers are arriving faster than anyone can train them."
      className="bg-surface-sunken"
    >
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat, i) => (
          <li key={stat.value}>
            <Reveal className="h-full" delay={i}>
              <Card className="flex h-full flex-col p-6">
                <p className="font-display text-4xl font-bold tracking-tight text-primary-700 lg:text-5xl">
                  {stat.value}
                </p>
                <p className="mt-2 flex-1 text-lg leading-snug font-medium text-ink">
                  {stat.label}
                </p>
                <p className="mt-4 text-sm text-muted-600">Source: {stat.source}</p>
              </Card>
            </Reveal>
          </li>
        ))}
      </ul>
    </Section>
  )
}
