import { AlertTriangle, BookOpen, DoorOpen, Lightbulb, MessageCircle, Search } from 'lucide-react'
import type { ReactNode } from 'react'
import { useParams } from 'react-router-dom'
import { Badge } from '@/components/ui/Badge'
import { ButtonLink } from '@/components/ui/ButtonLink'
import { EmptyState } from '@/components/ui/EmptyState'
import { PageHeader } from '@/components/ui/PageHeader'
import { ProgressBar } from '@/components/ui/ProgressBar'
import { Skeleton } from '@/components/ui/Skeleton'
import { Tabs } from '@/components/ui/Tabs'
import { Behaves, Clears, Detect, Nctb } from '@/features/bank/EntryParts'
import { SeenInClasses } from '@/features/bank/SeenInClasses'
import { useAsync } from '@/lib/useAsync'
import { getBankEntry } from '@/services/mockApi'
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

function Entry({ m }: { m: Misconception }) {
  return (
    <div className="space-y-6">
      <PageHeader
        title={m.title.en}
        subtitle={
          <span lang="bn" className="text-base">
            {m.title.bn}
          </span>
        }
        actions={
          <ButtonLink to={`/app/practise?misconception=${m.id}`} className="w-full sm:w-auto">
            <DoorOpen aria-hidden="true" className="size-5" /> Practise this misconception
          </ButtonLink>
        }
      />
      <div className="flex flex-wrap items-center gap-3">
        <span className="rounded-md bg-muted-100 px-2 py-0.5 font-mono text-xs font-semibold text-muted-700">
          {m.id}
        </span>
        <Badge tone="accent" className="capitalize">
          {m.topic}
        </Badge>
        <ProgressBar
          value={m.prevalence}
          max={100}
          label={`Seen in ${m.prevalence}% of sections`}
          showValue
          size="sm"
          tone="accent"
          className="w-full sm:w-64"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[13rem_minmax(0,1fr)] xl:grid-cols-[13rem_minmax(0,1fr)_18rem]">
        {/* Desktop: sticky table of contents + anchored sections */}
        <nav aria-label="On this page" className="hidden lg:block">
          <ol className="sticky top-24 space-y-1 text-sm">
            {ENTRY_SECTIONS.map((s, i) => (
              <li key={s.id}>
                <a
                  href={`#${s.id}`}
                  className="flex min-h-9 items-center gap-2 rounded-lg px-3 py-1.5 font-medium text-muted-700 hover:bg-primary-50 hover:text-primary-800"
                >
                  <span className="tabular-nums text-muted-500">{i + 1}.</span> {s.label}
                </a>
              </li>
            ))}
          </ol>
        </nav>
        <div className="hidden space-y-10 lg:block">
          {ENTRY_SECTIONS.map((s, i) => (
            <section key={s.id} id={s.id} aria-labelledby={`${s.id}-h`} className="scroll-mt-24">
              <h2 id={`${s.id}-h`} className="mb-4 text-xl font-semibold">
                {i + 1}. {s.label}
              </h2>
              {s.render(m)}
            </section>
          ))}
        </div>

        {/* Mobile and tablet: tabs */}
        <Tabs
          label="Entry sections"
          className="lg:hidden"
          items={ENTRY_SECTIONS.map((s) => ({ ...s, content: s.render(m) }))}
        />

        <aside className="lg:col-start-2 xl:col-start-3 xl:row-start-1">
          <div className="xl:sticky xl:top-24">
            <SeenInClasses id={m.id} />
          </div>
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
      <div className="space-y-6" aria-busy="true" aria-label="Loading entry">
        <Skeleton className="h-16 w-2/3" />
        <Skeleton className="h-96" />
      </div>
    )
  return <Entry m={data} />
}
