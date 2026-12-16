import { useState, type FormEvent } from 'react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardBody, CardHeader } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { Switch } from '@/components/ui/Switch'
import { useToast } from '@/context/useToast'
import { updateAdminSchool } from '@/services/api'
import type { AdminSchool, AdminSchoolPatch } from '@/types'
import { day, usd } from './format'
import { SchoolUsers } from './SchoolUsers'

const WARN_AT = 0.8 // as in backend/app/services/budget.py

export function SchoolCard({ school: loaded }: { school: AdminSchool }) {
  const { toast } = useToast()
  const [school, setSchool] = useState(loaded)
  const [budget, setBudget] = useState(String(loaded.monthBudgetUsd))
  const [saving, setSaving] = useState(false)
  const [peopleOpen, setPeopleOpen] = useState(false)
  const share = school.monthBudgetUsd > 0 ? school.monthSpentUsd / school.monthBudgetUsd : 1

  async function save(changes: AdminSchoolPatch) {
    setSaving(true)
    try {
      setSchool(await updateAdminSchool(school.id, changes))
      toast({ tone: 'success', title: `${school.name} saved` })
    } catch (error) {
      toast({
        tone: 'error',
        title: 'Not saved',
        description: error instanceof Error ? error.message : undefined,
      })
    } finally {
      setSaving(false)
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    void save({ monthBudgetUsd: Number(budget) })
  }

  return (
    <Card>
      <CardHeader
        title={school.name}
        description={`Joined ${day(school.createdAt)} · ${school.users} users · ${school.students} students`}
        action={
          <div className="flex flex-wrap gap-2">
            {school.closedAt && <Badge tone="danger">Closed {day(school.closedAt)}</Badge>}
            <Badge tone={school.consentSignedBy ? 'success' : 'warning'}>
              {school.consentSignedBy
                ? `Consent: ${school.consentSignedBy}, ${day(school.consentSignedAt)}`
                : 'No consent yet'}
            </Badge>
          </div>
        }
      />
      <CardBody className="space-y-4">
        <form onSubmit={onSubmit} className="flex flex-wrap items-end gap-3">
          <p className="min-w-40 flex-1 self-center">
            AI this month: <strong>{usd(school.monthSpentUsd)}</strong>
            {share >= WARN_AT && (
              <Badge tone={share >= 1 ? 'danger' : 'warning'} className="ml-2">
                {share >= 1 ? 'Used up' : 'Nearly used up'}
              </Badge>
            )}
          </p>
          <Input
            label="Monthly budget (US$)"
            type="number"
            min={0}
            max={5000}
            step="any"
            required
            value={budget}
            onChange={(e) => setBudget(e.target.value)}
            className="w-36"
          />
          <Button type="submit" variant="outline" disabled={saving}>
            Save
          </Button>
        </form>
        <div className="grid gap-x-8 gap-y-3 sm:grid-cols-2">
          <Switch
            checked={school.voicePractice}
            disabled={saving}
            onCheckedChange={(voicePractice) => void save({ voicePractice })}
            label="Voice practice"
            description="Off: lessons go on in text."
          />
          <Switch
            checked={school.aiSathi}
            disabled={saving}
            onCheckedChange={(aiSathi) => void save({ aiSathi })}
            label="Sathi"
            description="Off: people see that it is turned off for now."
          />
        </div>
        <Button
          variant="ghost"
          size="sm"
          aria-expanded={peopleOpen}
          onClick={() => setPeopleOpen((open) => !open)}
        >
          {peopleOpen ? 'Hide users' : 'Show users'}
        </Button>
        {peopleOpen && <SchoolUsers schoolId={school.id} />}
      </CardBody>
    </Card>
  )
}
