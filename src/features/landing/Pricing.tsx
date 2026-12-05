import { Check, Minus } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { ButtonLink } from '@/components/ui/ButtonLink'
import { cn } from '@/lib/cn'
import { Reveal, Section } from './Section'

type Tier = {
  name: string
  price: string
  unit?: string
  note?: string
  audience: string
  payment: string
  cta: string
  featured?: boolean
}

const tiers: Tier[] = [
  {
    name: 'Free',
    price: '৳0',
    audience: 'Any teacher trying it',
    payment: 'No payment',
    cta: 'Start free',
  },
  {
    name: 'Shikkhok Pro',
    price: '৳250',
    unit: 'a month',
    note: 'or ৳2,500 a year',
    audience: 'Individual teachers, private tutors, job candidates, B.Ed students',
    payment: 'bKash or Nagad, prepaid',
    cta: 'Go Pro',
    featured: true,
  },
  {
    name: 'School',
    price: '৳350',
    unit: 'per teacher a month',
    note: 'As many teachers as needed',
    audience: 'Private schools, chains, colleges, NGO programmes',
    payment: 'Yearly contract in 3 term instalments',
    cta: 'Try with your school',
  },
]

/** One value per tier, in `tiers` order. "Yes" and "No" render as icons. */
const features: [string, string, string, string][] = [
  [
    'Check: AI marks sheets',
    '1 test a month, up to 20 sheets',
    '5 tests a month, up to 60 sheets each',
    '10 tests a month per teacher, up to 100 sheets each',
  ],
  ['Practise: text', '2 sessions a month', 'Unlimited', 'Unlimited'],
  [
    'Practise: voice',
    'No',
    '2 sessions a month',
    '1 per teacher a month, plus 8 for every new hire',
  ],
  ['Coach feedback', 'Score only', 'Full feedback and replay', 'Full feedback and replay'],
  ['Prove: re-check', 'No', 'Yes', 'Yes'],
  ['Reteach pack', 'Preview only', 'Yes', 'Yes'],
  ['Shikkhok Sathi', '10 questions a month', 'Yes', 'Yes'],
  ['Mentor review', 'No', 'No', 'Yes'],
  ['Principal dashboard', 'No', 'No', 'Yes'],
]

function Value({ value }: { value: string }) {
  if (value === 'Yes')
    return (
      <>
        <Check aria-hidden="true" className="size-5 shrink-0 text-primary-600" />
        <span className="sr-only">Yes</span>
      </>
    )
  if (value === 'No')
    return (
      <>
        <Minus aria-hidden="true" className="size-5 shrink-0 text-muted-500" />
        <span className="sr-only">No</span>
      </>
    )
  return <span>{value}</span>
}

function TierCard({ tier, index }: { tier: Tier; index: number }) {
  return (
    <div
      className={cn(
        'relative flex h-full flex-col rounded-2xl border bg-white p-6 shadow-soft',
        tier.featured ? 'border-primary-600 ring-2 ring-primary-600' : 'border-line',
      )}
    >
      {tier.featured && (
        <Badge tone="success" className="absolute -top-3 left-6 bg-success-50 ring-success-600/30">
          Most popular
        </Badge>
      )}
      <h3 className="text-lg font-bold">{tier.name}</h3>
      <p className="mt-4 font-display text-4xl font-bold tracking-tight">{tier.price}</p>
      {/* Fixed-height lines so the dividers below line up across cards. */}
      <p className="mt-1 min-h-6 text-muted-600">{tier.unit}</p>
      <p className="min-h-5 text-sm font-medium text-primary-700">{tier.note}</p>

      <dl className="mt-5 space-y-3 border-t border-line pt-5 text-sm">
        <div>
          <dt className="font-semibold text-muted-700">Who it is for</dt>
          <dd className="mt-0.5 text-ink">{tier.audience}</dd>
        </div>
        <div>
          <dt className="font-semibold text-muted-700">How to pay</dt>
          <dd className="mt-0.5 text-ink">{tier.payment}</dd>
        </div>
      </dl>

      {/* Below md the comparison table is hidden, so each card lists its own features. */}
      <ul className="mt-5 space-y-2.5 border-t border-line pt-5 text-sm md:hidden">
        {features.map(([label, ...values]) => (
          <li key={label} className="flex items-start justify-between gap-4">
            <span className="text-muted-700">{label}</span>
            <span className="flex justify-end text-right font-medium text-ink">
              <Value value={values[index]} />
            </span>
          </li>
        ))}
      </ul>

      <div className="flex-1" />
      <ButtonLink
        to="/login"
        variant={tier.featured ? 'primary' : 'outline'}
        className="mt-6 w-full"
      >
        {tier.cta}
      </ButtonLink>
    </div>
  )
}

export function Pricing() {
  return (
    <Section id="pricing" eyebrow="Pricing" title="Free for a teacher. Affordable for a school.">
      <ul className="grid gap-5 md:grid-cols-3">
        {tiers.map((tier, i) => (
          <li key={tier.name}>
            <Reveal className="h-full" delay={i}>
              <TierCard tier={tier} index={i} />
            </Reveal>
          </li>
        ))}
      </ul>

      <Reveal className="mt-10 hidden md:block">
        <div className="overflow-hidden rounded-2xl border border-line bg-white shadow-soft">
          <table className="w-full table-fixed text-left text-sm">
            <caption className="sr-only">What each plan includes</caption>
            <thead className="bg-muted-50">
              <tr>
                <th scope="col" className="w-[22%] px-5 py-4 font-semibold text-muted-700">
                  Feature
                </th>
                {tiers.map((tier) => (
                  <th
                    key={tier.name}
                    scope="col"
                    className={cn(
                      'px-5 py-4 text-base font-bold text-ink',
                      tier.featured && 'bg-primary-50 text-primary-800',
                    )}
                  >
                    {tier.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {features.map(([label, ...values]) => (
                <tr key={label}>
                  <th scope="row" className="px-5 py-3.5 align-top font-semibold text-ink">
                    {label}
                  </th>
                  {values.map((value, i) => (
                    <td
                      key={tiers[i].name}
                      className={cn(
                        'px-5 py-3.5 align-top text-muted-800',
                        tiers[i].featured && 'bg-primary-50/40',
                      )}
                    >
                      <span className="flex">
                        <Value value={value} />
                      </span>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Reveal>
    </Section>
  )
}
