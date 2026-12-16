import { BookOpen, FileText, Languages, Pencil, Printer, Users } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { PageHeader } from '@/components/ui/PageHeader'
import { Tabs } from '@/components/ui/Tabs'
import { useToast } from '@/context/useToast'
import { GroupsTab } from './GroupsTab'
import { LessonPlanTab } from './LessonPlanTab'
import { PrintPack } from './PrintPack'
import { WorksheetsTab } from './WorksheetsTab'
import { messageOf } from '@/lib/validate'
import { getStudent, movePackStudent, rewriteReteachInBangla, savePack } from '@/services/api'
import type { ReteachPack, ReteachText, Worksheet } from '@/types'

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })

/** A finished pack: move students, reword the plan, check answers, print. */
export function Pack({ pack }: { pack: ReteachPack }) {
  const { toast } = useToast()
  const [tab, setTab] = useState('groups')
  const [groups, setGroups] = useState(pack.groups)
  const [steps, setSteps] = useState(pack.lessonPlan)
  const [worksheets, setWorksheets] = useState(pack.worksheets)
  const [savedSteps, setSavedSteps] = useState(pack.lessonPlan)
  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [rewrite, setRewrite] = useState<'idle' | 'loading' | 'done'>('idle')
  const classLabel = `Class ${pack.title.split(' ')[0]}`
  const builtOn = formatDate(pack.createdAt)

  async function move(studentId: string, toGroupId: string) {
    const to = groups.find((g) => g.id === toGroupId)
    if (!to) return
    try {
      const saved = await movePackStudent(pack.testId, studentId, toGroupId)
      // Only who is where: the wording on screen may be the Bangla one.
      setGroups((gs) =>
        gs.map((g) => ({
          ...g,
          studentIds: saved.groups.find((x) => x.id === g.id)?.studentIds ?? g.studentIds,
        })),
      )
      toast({
        title: `Moved ${getStudent(studentId)?.name ?? studentId} to ${to.name}`,
        tone: 'success',
      })
    } catch (e) {
      toast({ title: 'Not moved', description: messageOf(e), tone: 'error' })
    }
  }

  async function askSathi() {
    setRewrite('loading')
    let bn: ReteachText
    try {
      bn = await rewriteReteachInBangla(pack.testId)
    } catch (e) {
      setRewrite('idle')
      toast({
        title: 'Sathi could not rewrite this pack',
        description: messageOf(e),
        tone: 'error',
      })
      return
    }
    // Keep the teacher's group moves; only the wording changes.
    setGroups((gs) => gs.map((g) => ({ ...g, ...bn.groups[g.id] })))
    setSteps(bn.lessonPlan)
    setSavedSteps(bn.lessonPlan)
    setWorksheets((ws) => ws.map((w) => ({ ...w, ...bn.worksheets[w.id] })))
    setRewrite('done')
    toast({
      title: 'Sathi rewrote the pack in simple Bangla',
      description: 'Lesson plan, clearing moves and worksheet instructions are now in Bangla.',
      tone: 'success',
    })
  }

  async function toggleEdit() {
    setTab('plan')
    if (editing && steps !== savedSteps) {
      setSaving(true)
      try {
        await savePack(pack.testId, { lessonPlan: steps })
        setSavedSteps(steps)
        toast({ title: 'Plan saved', tone: 'success' })
      } catch (e) {
        toast({ title: 'Plan not saved', description: messageOf(e), tone: 'error' })
        return
      } finally {
        setSaving(false)
      }
    }
    setEditing((e) => !e)
  }

  async function saveWorksheet(changed: Worksheet) {
    const next = worksheets.map((w) => (w.id === changed.id ? changed : w))
    try {
      await savePack(pack.testId, { worksheets: next })
      setWorksheets(next)
    } catch (e) {
      toast({ title: 'Answer not saved', description: messageOf(e), tone: 'error' })
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Reteach pack: ${pack.title}`}
        subtitle={`Built from Check results on ${builtOn}`}
        actions={
          <>
            <Button variant="outline" iconLeft={<Printer />} onClick={() => window.print()}>
              Print pack
            </Button>
            <Button
              variant={editing ? 'primary' : 'outline'}
              iconLeft={<Pencil />}
              aria-pressed={editing}
              loading={saving}
              disabled={rewrite === 'loading'}
              onClick={() => void toggleEdit()}
            >
              {editing ? 'Done editing' : 'Edit plan'}
            </Button>
            <Button
              variant="secondary"
              iconLeft={<Languages />}
              loading={rewrite === 'loading'}
              disabled={rewrite === 'done' || editing}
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
            content: <GroupsTab groups={groups} onMove={(s, g) => void move(s, g)} />,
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
              <WorksheetsTab
                worksheets={worksheets}
                groups={groups}
                classLabel={classLabel}
                onSave={saveWorksheet}
              />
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
