import { AlertTriangle, BookOpen, DoorOpen, Lightbulb, MessageCircle, Search } from 'lucide-react'
import type { ReactNode } from 'react'
import { useParams } from 'react-router-dom'
import { Badge } from '@/components/ui/Badge'
import { ButtonLink } from '@/components/ui/ButtonLink'
import { EmptyState } from '@/components/ui/EmptyState'
import { Card } from '@/components/ui/Card'
import { ProgressBar } from '@/components/ui/ProgressBar'
import { Skeleton } from '@/components/ui/Skeleton'
import { Tabs } from '@/components/ui/Tabs'
import { Behaves, Clears, Detect, Nctb } from '@/features/bank/EntryParts'
import { SeenInClasses } from '@/features/bank/SeenInClasses'
import { useAsync } from '@/lib/useAsync'
import { getBankEntry } from '@/services/api'
import type { Misconception } from '@/types'

type EntrySection = {
  id: string
  label: string
  icon: ReactNode
  render: (m: Misconception) => ReactNode
}

const ENTRY_SECTIONS: EntrySection[] = [
  { id: 'detect', label: 'How to detect it', icon: <Search />, render: (m) => <Detect m={m} /> },
  {
    id: 'behaves',
    label: 'How an AI student behaves',
    icon: <MessageCircle />,
    render: (m) => <Behaves m={m} />,
  },
  { id: 'clears', label: 'What clears it', icon: <Lightbulb />, render: (m) => <Clears m={m} /> },
  { id: 'nctb', label: 'NCTB link', icon: <BookOpen />, render: (m) => <Nctb m={m} /> },
]

function SectionCard({ s, index, m }: { s: EntrySection; index: number; m: Misconception }) {
  return (
    <section
      id={s.id}
      aria-labelledby={`${s.id}-h`}
      className="scroll-mt-24 rounded-xl border border-line bg-white shadow-soft"
    >
      <header className="flex items-center gap-3 border-b border-line px-5 py-4">
        <span
          aria-hidden="true"
          className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary-50 text-primary-700 [&>svg]:size-5"
        >
          {s.icon}
        </span>
        <div className="min-w-0">
          <p className="text-xs font-semibold tracking-wide text-muted-600 uppercase">
            Part {index + 1}
          </p>
          <h2 id={`${s.id}-h`} className="text-lg font-semibold text-ink">
            {s.label}
          </h2>
        </div>
      </header>
      <div className="p-5">{s.render(m)}</div>
    </section>
  )
}

function Entry({ m }: { m: Misconception }) {
  return (
    <div className="space-y-6">
      <Card className="overflow-hidden">
        <div className="flex flex-col gap-5 p-5 sm:p-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-muted-100 px-2 py-0.5 font-mono text-xs font-semibold text-muted-700">
                {m.id}
              </span>
              <Badge tone="accent" className="capitalize">
                {m.topic}
              </Badge>
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">{m.title.en}</h1>
            <p lang="bn" className="text-lg text-muted-700">
              {m.title.bn}
            </p>
          </div>
          <ButtonLink
            to={`/app/practise?misconception=${m.id}`}
            className="w-full shrink-0 sm:w-auto sm:self-start lg:self-auto"
          >
            <DoorOpen aria-hidden="true" className="size-5" /> Practise this misconception
          </ButtonLink>
        </div>
        <div className="border-t border-line bg-surface px-5 py-4 sm:px-6">
          <ProgressBar
            value={m.prevalence}
            max={100}
            label={`Seen in ${m.prevalence}% of sections nationwide`}
            showValue
            size="sm"
            tone="accent"
            className="w-full max-w-md"
          />
        </div>
      </Card>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="hidden space-y-6 lg:block">
          {ENTRY_SECTIONS.map((s, i) => (
            <SectionCard key={s.id} s={s} index={i} m={m} />
          ))}
        </div>

        {/* Mobile and tablet: tabs */}
        <Card className="p-4 sm:p-5 lg:hidden">
          <Tabs
            label="Entry sections"
            items={ENTRY_SECTIONS.map((s) => ({ ...s, content: s.render(m) }))}
          />
        </Card>

        <aside className="space-y-6 lg:sticky lg:top-24">
          <nav
            aria-label="On this page"
            className="hidden rounded-xl border border-line bg-white p-2 shadow-soft lg:block"
          >
            <p className="px-3 pt-2 pb-1 text-xs font-semibold tracking-wide text-muted-600 uppercase">
              On this page
            </p>
            <ol>
              {ENTRY_SECTIONS.map((s) => (
                <li key={s.id}>
                  <a
                    href={`#${s.id}`}
                    className="flex min-h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium text-muted-700 hover:bg-primary-50 hover:text-primary-800 [&>svg]:size-4 [&>svg]:shrink-0 [&>svg]:text-muted-500"
                  >
                    {s.icon}
                    {s.label}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
          <SeenInClasses id={m.id} />
        </aside>
      </div>
    </div>
  )
}

export function BankEntryPage() {
  const { id = '' } = useParams()
  const { data, error } = useAsync(() => getBankEntry(id), `bank:${id}`)

  if (error)
    return (
      <EmptyState
        icon={<AlertTriangle />}
        title="We couldn't find that entry"
        description={error.message}
        action={<ButtonLink to="/app/bank">Back to the bank</ButtonLink>}
      />
    )
  if (!data)
    return (
      <div className="space-y-6" role="status" aria-busy="true" aria-label="Loading entry">
        <Skeleton className="h-16 w-2/3" />
        <Skeleton className="h-96" />
      </div>
    )
  return <Entry m={data} />
}
