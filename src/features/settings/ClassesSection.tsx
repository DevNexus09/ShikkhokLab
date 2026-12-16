import { Upload } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Card, CardBody, CardHeader } from '@/components/ui/Card'
import { ErrorState } from '@/components/ui/ErrorState'
import { Skeleton } from '@/components/ui/Skeleton'
import { useRole } from '@/context/useRole'
import { AddClassForm } from '@/features/onboarding/AddClassForm'
import { useAsync } from '@/lib/useAsync'
import { messageOf } from '@/lib/validate'
import { addSection, getClasses } from '@/services/api'
import type { ClassSection } from '@/types'
import { ImportStudentsModal } from './ImportStudentsModal'

export function ClassesSection() {
  const { account } = useRole()
  const { data, error, reload } = useAsync(getClasses, `classes:${account?.id}`)
  const [importing, setImporting] = useState<ClassSection>()

  return (
    <Card id="classes">
      <CardHeader
        title="Your classes"
        description="Add a class, or replace roll numbers with your students' names."
      />
      <CardBody className="space-y-6">
        {error ? (
          <ErrorState error={error} onRetry={reload} />
        ) : !data ? (
          <Skeleton className="h-28" />
        ) : data.length === 0 ? (
          <p className="text-muted-600">No classes added yet.</p>
        ) : (
          <ul className="divide-y divide-line">
            {data.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <span>
                  <span className="block font-semibold">{c.name}</span>
                  <span className="text-sm text-muted-600">{c.students.length} students</span>
                </span>
                <Button
                  variant="outline"
                  iconLeft={<Upload aria-hidden="true" />}
                  aria-label={`Import names for ${c.name}`}
                  onClick={() => setImporting(c)}
                >
                  Import names
                </Button>
              </li>
            ))}
          </ul>
        )}
        <AddClassForm
          onAdd={async (section) => {
            try {
              await addSection(section)
              reload()
            } catch (e) {
              return messageOf(e)
            }
          }}
        />
      </CardBody>
      {importing && (
        <ImportStudentsModal
          section={importing}
          onClose={() => setImporting(undefined)}
          onSaved={reload}
        />
      )}
    </Card>
  )
}
