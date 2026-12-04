import { AlertTriangle, BookOpen, FileText, Languages, Pencil, Printer, Users } from 'lucide-react'
import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { ButtonLink } from '@/components/ui/ButtonLink'
import { EmptyState } from '@/components/ui/EmptyState'
import { PageHeader } from '@/components/ui/PageHeader'
import { Skeleton } from '@/components/ui/Skeleton'
import { Tabs } from '@/components/ui/Tabs'
import { useToast } from '@/context/useToast'
import { GroupsTab } from '@/features/reteach/GroupsTab'
import { LessonPlanTab } from '@/features/reteach/LessonPlanTab'
import { PrintPack } from '@/features/reteach/PrintPack'
import { WorksheetsTab } from '@/features/reteach/WorksheetsTab'
import { useAsync } from '@/lib/useAsync'
import { getReteachPack, getStudentName, rewriteReteachInBangla } from '@/services/mockApi'
import type { ReteachPack } from '@/types'

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })

function Pack({ pack }: { pack: ReteachPack }) {
  const { toast } = useToast()
  const [tab, setTab] = useState('groups')
  const [groups, setGroups] = useState(pack.groups)
  const [steps, setSteps] = useState(pack.lessonPlan)
  const [worksheets, setWorksheets] = useState(pack.worksheets)
  const [editing, setEditing] = useState(false)
  const [rewrite, setRewrite] = useState<'idle' | 'loading' | 'done'>('idle')
  const classLabel = `Class ${pack.title.split(' ')[0]}`
  const builtOn = formatDate(pack.createdAt)

  function move(studentId: string, toGroupId: string) {
    const to = groups.find((g) => g.id === toGroupId)
    if (!to) return
    setGroups((gs) =>
      gs.map((g) => {
        const rest = g.studentIds.filter((s) => s !== studentId)
        return g.id === toGroupId
          ? { ...g, studentIds: [...rest, studentId].sort() }
          : { ...g, studentIds: rest }
      }),
    )
    toast({
      title: `Moved ${getStudentName(studentId) ?? studentId} to ${to.name}`,
      tone: 'success',
    })
  }

  async function askSathi() {
    setRewrite('loading')
    const bn = await rewriteReteachInBangla(pack.testId).catch(() => undefined)
    if (!bn) {
      setRewrite('idle')
      toast({ title: 'Sathi could not rewrite this pack', tone: 'error' })
      return
    }
    // Keep the teacher's group moves; only the wording changes.
    setGroups((gs) => gs.map((g) => ({ ...g, ...bn.groups[g.id] })))
    setSteps(bn.lessonPlan)
    setWorksheets((ws) => ws.map((w) => ({ ...w, ...bn.worksheets[w.id] })))
    setRewrite('done')
    toast({
      title: 'Sathi rewrote the pack in simple Bangla',
      description: 'Lesson plan, clearing moves and worksheet instructions are now in Bangla.',
      tone: 'success',
    })
  }

  function toggleEdit() {
    setEditing((e) => !e)
    setTab('plan')
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Reteach pack: ${pack.title}`}
        subtitle={`Built from Find results on ${builtOn}`}
        actions={
          <>
            <Button variant="outline" iconLeft={<Printer />} onClick={() => window.print()}>
              Print pack
            </Button>
            <Button
              variant={editing ? 'primary' : 'outline'}
              iconLeft={<Pencil />}
              aria-pressed={editing}
              onClick={toggleEdit}
            >
              {editing ? 'Done editing' : 'Edit plan'}
            </Button>
            <Button
              variant="secondary"
              iconLeft={<Languages />}
              loading={rewrite === 'loading'}
              disabled={rewrite === 'done'}
              onClick={askSathi}
            >
              {rewrite === 'loading'
                ? 'Sathi is rewriting…'
                : rewrite === 'done'
                  ? 'Rewritten in Bangla'
                  : 'Ask Sathi to rewrite in simple Bangla'}
            </Button>
          </>
        }
      />
      <div aria-live="polite" className="sr-only">
        {rewrite === 'loading' && 'Sathi is rewriting the pack in simple Bangla.'}
      </div>

      <Tabs
        label="Reteach pack sections"
        value={tab}
        onValueChange={setTab}
        className={rewrite === 'loading' ? 'animate-pulse' : undefined}
        items={[
          {
            id: 'groups',
            label: 'Groups',
            icon: <Users aria-hidden="true" />,
            content: <GroupsTab groups={groups} onMove={move} />,
          },
          {
            id: 'plan',
            label: 'Lesson plan',
            icon: <BookOpen aria-hidden="true" />,
            content: (
              <LessonPlanTab steps={steps} groups={groups} editing={editing} onChange={setSteps} />
            ),
          },
          {
            id: 'worksheets',
            label: 'Worksheets',
            icon: <FileText aria-hidden="true" />,
            content: (
              <WorksheetsTab worksheets={worksheets} groups={groups} classLabel={classLabel} />
            ),
          },
        ]}
      />

      <PrintPack
        title={pack.title}
        builtOn={builtOn}
        classLabel={classLabel}
        groups={groups}
        steps={steps}
        worksheets={worksheets}
      />
    </div>
  )
}

export function ReteachPage() {
  const { testId = '' } = useParams()
  const { data, error } = useAsync(() => getReteachPack(testId), `reteach:${testId}`)

  if (error)
    return (
      <EmptyState
        icon={<AlertTriangle />}
        title="No reteach pack for this test yet"
        description={error.message}
        action={<ButtonLink to="/app/find">Back to class tests</ButtonLink>}
      />
    )
  if (!data)
    return (
      <div className="space-y-6" aria-busy="true" aria-label="Loading reteach pack">
        <Skeleton className="h-16 w-2/3" />
        <Skeleton className="h-11 w-full max-w-md" />
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-56" />
          ))}
        </div>
      </div>
    )
  return <Pack key={testId} pack={data} />
}
