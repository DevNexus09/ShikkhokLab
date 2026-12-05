import { ScanSearch, Users } from 'lucide-react'
import { Avatar } from '@/components/ui/Avatar'
import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { Fraction } from '@/components/ui/Fraction'

const holders = ['Sabbir Hossain', 'Mitu Akter', 'Rafi Islam', 'Nusrat Jahan']
const students = ['সাব্বির', 'মিতু', 'রাফি']

/** A composed product preview from real components: a Check result over a practice classroom. */
export function HeroPreview() {
  return (
    <div
      aria-label="Product preview"
      role="img"
      className="relative mx-auto w-full max-w-md lg:max-w-none"
    >
      <div className="on-dark ml-auto w-[92%] rounded-2xl bg-chalk p-5 text-chalk-text shadow-lift sm:p-6">
        <div className="flex items-center justify-between text-sm">
          <span className="inline-flex items-center gap-2 font-semibold">
            <Users aria-hidden="true" className="size-4" /> Practice classroom
          </span>
          <span className="inline-flex items-center gap-1.5 text-chalk-text/80">
            <span className="size-2 animate-pulse rounded-full bg-accent-400" /> Live
          </span>
        </div>
        <div className="mt-5 flex items-end gap-3">
          {students.map((name, i) => (
            <div key={name} className="flex flex-col items-center gap-1.5">
              <Avatar
                name={name}
                size={i === 0 ? 'lg' : 'md'}
                className={i === 0 ? 'ring-2 ring-accent-400' : ''}
              />
              <span lang="bn" className="text-xs">
                {name}
              </span>
            </div>
          ))}
        </div>
        <p
          lang="bn"
          className="relative mt-4 mb-16 rounded-xl rounded-tl-sm bg-white px-4 py-3 text-ink sm:mb-20"
        >
          ৩ তো ২-এর চেয়ে বড়, তাহলে ১/৩ বড় হবে না?
        </p>
      </div>

      <Card className="relative z-10 -mt-14 w-[88%] p-5 shadow-lift sm:-mt-16 sm:p-6">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-2 text-sm font-semibold text-muted-700">
            <ScanSearch aria-hidden="true" className="size-4 text-primary-600" /> Check · Class 7A
          </span>
          <Badge tone="danger" dot>
            FR-01
          </Badge>
        </div>
        <p className="mt-3 font-display text-4xl font-bold text-ink">
          14 <span className="text-xl font-semibold text-muted-600">of 40</span>
        </p>
        <p className="mt-1 text-lg text-muted-700">
          think <Fraction numerator={1} denominator={3} variant="inline" /> &gt;{' '}
          <Fraction numerator={1} denominator={2} variant="inline" />
        </p>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted-100">
          <div className="h-full w-[35%] rounded-full bg-danger-500" />
        </div>
        <div className="mt-4 flex -space-x-2">
          {holders.map((name) => (
            <Avatar key={name} name={name} size="sm" className="ring-2 ring-white" />
          ))}
          <span className="inline-flex size-8 items-center justify-center rounded-full bg-muted-100 text-xs font-semibold text-muted-700 ring-2 ring-white">
            +10
          </span>
        </div>
      </Card>
    </div>
  )
}
