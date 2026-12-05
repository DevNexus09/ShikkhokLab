import { Check } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { ButtonLink } from '@/components/ui/ButtonLink'
import { cn } from '@/lib/cn'
import { Reveal, Section } from './Section'

type Tier = {
  name: string
  price: string
  unit: string
  note?: string
  points: string[]
  cta: string
  featured?: boolean
}

const tiers: Tier[] = [
  {
    name: 'Individual',
    price: 'Free',
    unit: 'to start',
    note: 'Pro: ৳249 per month',
    points: ['Check for one class', '3 practice sessions a month', 'Misconception Bank'],
    cta: 'Start free',
  },
  {
    name: 'School',
    price: '৳400',
    unit: 'per teacher per month',
    points: ['Everything in Pro', 'Mentor review across staff', 'Principal dashboard'],
    cta: 'Try with your school',
    featured: true,
  },
  {
    name: 'Teacher-education college',
    price: '≈ ৳5 lakh',
    unit: 'per year',
    points: [
      'Practice for every B.Ed cohort',
      'Tutor review of replays',
      'Cohort progress reports',
    ],
    cta: 'Book a walkthrough',
  },
  {
    name: 'NGO / Government',
    price: 'Custom',
    unit: 'by programme',
    points: [
      'District and upazila roll-out',
      'Offline-first deployment',
      'SDG 4 outcome reporting',
    ],
    cta: 'Talk to us',
  },
]

export function Pricing() {
  return (
    <Section id="pricing" eyebrow="Pricing" title="Free for a teacher. Affordable for a school.">
      <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {tiers.map((tier, i) => (
          <li key={tier.name}>
            <Reveal className="h-full" delay={i}>
              <div
                className={cn(
                  'flex h-full flex-col rounded-2xl border bg-white p-6 shadow-soft',
                  tier.featured ? 'border-primary-600 ring-2 ring-primary-600' : 'border-line',
                )}
              >
                <div className="flex min-h-7 items-center justify-between gap-2">
                  <h3 className="text-lg font-bold">{tier.name}</h3>
                  {tier.featured && <Badge tone="success">Most popular</Badge>}
                </div>
                <p className="mt-4 font-display text-4xl font-bold tracking-tight">{tier.price}</p>
                <p className="mt-1 text-muted-600">{tier.unit}</p>
                {tier.note && (
                  <p className="mt-1 text-sm font-medium text-primary-700">{tier.note}</p>
                )}
                <ul className="mt-6 flex-1 space-y-2.5">
                  {tier.points.map((point) => (
                    <li key={point} className="flex gap-2.5">
                      <Check
                        aria-hidden="true"
                        className="mt-0.5 size-5 shrink-0 text-primary-600"
                      />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
                <ButtonLink
                  to="/login"
                  variant={tier.featured ? 'primary' : 'outline'}
                  className="mt-6 w-full"
                >
                  {tier.cta}
                </ButtonLink>
              </div>
            </Reveal>
          </li>
        ))}
      </ul>
    </Section>
  )
}
