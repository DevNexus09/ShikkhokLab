import { Library, SearchX } from 'lucide-react'
import { useState } from 'react'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorState } from '@/components/ui/ErrorState'
import { Input } from '@/components/ui/Input'
import { PageHeader } from '@/components/ui/PageHeader'
import { Select } from '@/components/ui/Select'
import { Skeleton } from '@/components/ui/Skeleton'
import { BankCard } from '@/features/bank/BankCard'
import { useAsync } from '@/lib/useAsync'
import { getBank } from '@/services/api'

type Sort = 'most' | 'least'

export function BankListPage() {
  const { data, error, reload } = useAsync(getBank, 'bank')
  const [query, setQuery] = useState('')
  const [topic, setTopic] = useState('all')
  const [chapter, setChapter] = useState('all')
  const [sort, setSort] = useState<Sort>('most')

  const chapters = [...new Set(data?.map((m) => m.nctb.chapter))]
  const q = query.trim().toLowerCase()
  const rows = data
    ?.filter(
      (m) =>
        (topic === 'all' || m.topic === topic) &&
        (chapter === 'all' || m.nctb.chapter === chapter) &&
        (!q || `${m.id} ${m.title.en} ${m.title.bn}`.toLowerCase().includes(q)),
    )
    .sort((a, b) => (sort === 'most' ? b.prevalence - a.prevalence : a.prevalence - b.prevalence))

  return (
    <div className="space-y-6">
      <PageHeader
        title="Misconception Bank"
        subtitle="Shared across every school using Shikkhok Lab. Each entry is built from real answer sheets."
      />

      <p className="flex items-start gap-3 rounded-xl border border-primary-100 bg-primary-50 p-4 text-primary-900">
        <Library aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
        Every entry knows how to detect a misconception, how an AI student with it behaves, and what
        teaching move clears it.
      </p>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Input
          label="Search"
          type="search"
          placeholder="English or Bangla title"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <Select label="Topic" value={topic} onChange={(e) => setTopic(e.target.value)}>
          <option value="all">All topics</option>
          <option value="fractions">Fractions</option>
          <option value="decimals">Decimals</option>
          <option value="ratio">Ratio</option>
        </Select>
        <Select label="NCTB chapter" value={chapter} onChange={(e) => setChapter(e.target.value)}>
          <option value="all">All chapters</option>
          {chapters.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </Select>
        <Select label="Sort" value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
          <option value="most">Most common first</option>
          <option value="least">Least common first</option>
        </Select>
      </div>

      {error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : !rows ? (
        <div
          className="grid gap-4 md:grid-cols-2 xl:grid-cols-3"
          aria-busy="true"
          role="status"
          aria-label="Loading bank"
        >
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="h-64" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <EmptyState
          icon={<SearchX />}
          title="No entries match"
          description="Try a different search word or clear the filters."
        />
      ) : (
        <>
          <p className="text-sm text-muted-600" aria-live="polite">
            {rows.length} of {data?.length} entries
          </p>
          <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {rows.map((m) => (
              <li key={m.id}>
                <BankCard m={m} />
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}
