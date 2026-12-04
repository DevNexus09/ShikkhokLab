import { BookOpen, Mic } from 'lucide-react'
import { Avatar } from '@/components/ui/Avatar'
import { ButtonLink } from '@/components/ui/ButtonLink'
import { Card, CardHeader } from '@/components/ui/Card'
import type { Misconception, Student } from '@/types'

type StillStrugglingProps = { misconception: Misconception; students: Student[]; testId: string }

export function StillStruggling({ misconception, students, testId }: StillStrugglingProps) {
  return (
    <Card>
      <CardHeader
        title="Still struggling"
        description={`${students.length} students still hold ${misconception.id}: ${misconception.title.en.toLowerCase()}`}
      />
      <div className="space-y-4 p-4 sm:p-5">
        <ul className="grid gap-2 sm:grid-cols-2">
          {students.map((s) => (
            <li key={s.id} className="flex items-center gap-3 rounded-lg border border-line p-2">
              <Avatar name={s.name} size="sm" />
              <span className="min-w-0">
                <span className="block truncate font-medium">{s.name}</span>
                <span className="block text-xs text-muted-600">Roll {s.roll}</span>
              </span>
            </li>
          ))}
        </ul>
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          <ButtonLink to="/app/practise" className="min-h-11">
            <Mic aria-hidden="true" className="mr-2" /> Practise for these students
          </ButtonLink>
          <ButtonLink to={`/app/reteach/${testId}`} variant="outline" className="min-h-11">
            <BookOpen aria-hidden="true" className="mr-2" /> Make a follow-up Reteach pack
          </ButtonLink>
        </div>
      </div>
    </Card>
  )
}
