import {
  ClipboardList,
  MessageSquareHeart,
  Presentation,
  ScanSearch,
  Sparkles,
  TrendingUp,
  type LucideIcon,
} from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { Reveal, Section } from './Section'

const features: { title: string; text: string; icon: LucideIcon }[] = [
  {
    title: 'Check',
    text: 'Phone photos of answer sheets become a class map of misconceptions, with the students behind each one.',
    icon: ScanSearch,
  },
  {
    title: 'Practise',
    text: 'A classroom simulator with five students who answer in Bangla, by voice or text, and a coach that scores you with quoted evidence.',
    icon: Presentation,
  },
  {
    title: 'Prove',
    text: 'A short re-check turns "I think it went well" into a before and after chart you can show.',
    icon: TrendingUp,
  },
  {
    title: 'Reteach pack',
    text: 'Groups, tasks and a board plan for each misconception, ready to print for tomorrow’s class.',
    icon: ClipboardList,
  },
  {
    title: 'Mentor review',
    text: 'Share a practice replay with a senior teacher, who comments on the exact moment that mattered.',
    icon: MessageSquareHeart,
  },
  {
    title: 'Shikkhok Sathi',
    text: 'An assistant that answers “why do students think this?” and points to the right part of the bank.',
    icon: Sparkles,
  },
]

export function Features() {
  return (
    <Section id="features" eyebrow="Features" title="Everything a teacher needs between two tests.">
      <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {features.map(({ title, text, icon: Icon }, i) => (
          <li key={title}>
            <Reveal className="h-full" delay={i % 3}>
              <Card className="h-full p-6">
                <span className="flex size-12 items-center justify-center rounded-xl bg-primary-50 text-primary-700">
                  <Icon aria-hidden="true" className="size-6" />
                </span>
                <h3 className="mt-4 text-xl font-bold">{title}</h3>
                <p className="mt-2 text-muted-700">{text}</p>
              </Card>
            </Reveal>
          </li>
        ))}
      </ul>
    </Section>
  )
}
