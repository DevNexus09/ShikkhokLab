import { ClipboardList, Plus } from 'lucide-react'
import { useState } from 'react'
import { ButtonLink } from '@/components/ui/ButtonLink'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorState } from '@/components/ui/ErrorState'
import { PageHeader } from '@/components/ui/PageHeader'
import { Select } from '@/components/ui/Select'
import { Skeleton } from '@/components/ui/Skeleton'
import { Tabs } from '@/components/ui/Tabs'
import { TestsList } from '@/features/find/TestsList'
import { useAsync } from '@/lib/useAsync'
import { getClasses, getTests } from '@/services/mockApi'

const TOPIC_TABS = [
  { id: 'all', label: 'All' },
  { id: 'fractions', label: 'Fractions' },
  { id: 'decimals', label: 'Decimals' },
  { id: 'ratio', label: 'Ratio' },
]

export function FindListPage() {
  const tests = useAsync(getTests, 'tests')
  const classes = useAsync(getClasses, 'classes')
  const [topic, setTopic] = useState('all')
  const [section, setSection] = useState('all')

  const rows = tests.data?.filter(
    (t) => (topic === 'all' || t.topic === topic) && (section === 'all' || t.sectionId === section),
  )

  const list = tests.error ? (
    <ErrorState error={tests.error} onRetry={tests.reload} />
  ) : !rows ? (
    <div className="space-y-3" aria-busy="true" aria-label="Loading tests">
      {[0, 1, 2].map((i) => (
        <Skeleton key={i} className="h-16 w-full" />
      ))}
    </div>
  ) : rows.length === 0 ? (
    <EmptyState
      icon={<ClipboardList />}
      title="No tests here yet"
      description="Run a diagnostic for this topic or section to see which misconceptions your class holds."
      action={
        <ButtonLink to="/app/find/new" variant="outline">
          New diagnostic
        </ButtonLink>
      }
    />
  ) : (
    <TestsList tests={rows} />
  )

  return (
    <div className="space-y-6">
      <PageHeader
        title="Find: class tests"
        subtitle="Each diagnostic shows which misconceptions your class holds, and who holds each one."
        actions={
          <ButtonLink to="/app/find/new">
            <Plus aria-hidden="true" /> New diagnostic
          </ButtonLink>
        }
      />

      <div className="sm:flex sm:justify-end">
        <Select
          label="Section"
          value={section}
          onChange={(e) => setSection(e.target.value)}
          className="sm:w-56"
        >
          <option value="all">All sections</option>
          {classes.data?.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </Select>
      </div>

      <Tabs
        label="Filter by topic"
        value={topic}
        onValueChange={setTopic}
        items={TOPIC_TABS.map((t) => ({ ...t, content: list }))}
      />
    </div>
  )
}
