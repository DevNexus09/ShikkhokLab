import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Card, CardBody, CardHeader } from '@/components/ui/Card'
import { useToast } from '@/context/useToast'
import { retryJob } from '@/services/api'
import type { JobsOverview } from '@/types'
import { taskName, time } from './format'

export function JobsPanel({ jobs: loaded }: { jobs: JobsOverview }) {
  const { toast } = useToast()
  const [jobs, setJobs] = useState(loaded)
  const [busy, setBusy] = useState<number>()

  async function runAgain(id: number) {
    setBusy(id)
    try {
      setJobs(await retryJob(id))
      toast({ tone: 'success', title: 'The job will run again now' })
    } catch (error) {
      toast({
        tone: 'error',
        title: 'The job was not started',
        description: error instanceof Error ? error.message : undefined,
      })
    } finally {
      setBusy(undefined)
    }
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader title="Right now" description="Background work: reading, marking and writing" />
        <CardBody className="space-y-3">
          {jobs.missed.length > 0 ? (
            <ul className="list-disc space-y-1 pl-5 font-medium text-danger-700">
              {jobs.missed.map((problem) => (
                <li key={problem}>{taskName(problem)}</li>
              ))}
            </ul>
          ) : (
            <p className="font-medium text-success-700">All work is done in time.</p>
          )}
          <ul className="space-y-1 text-sm text-muted-700">
            {jobs.waiting.map((w) => (
              <li key={w.task}>
                {taskName(w.task)}: {w.waiting} waiting, the oldest for {w.oldestSeconds} s
              </li>
            ))}
            {jobs.times.map((t) => (
              <li key={t.task}>
                {taskName(t.task)}: 95% done within {t.p95Seconds} s in the last hour
              </li>
            ))}
          </ul>
        </CardBody>
      </Card>
      <Card>
        <CardHeader title="Failed jobs" description="Kept for 30 days. The newest 100 are shown." />
        <CardBody>
          {jobs.failed.length === 0 && <p className="text-muted-600">None.</p>}
          <ul className="divide-y divide-line">
            {jobs.failed.map((job) => (
              <li key={job.id} className="flex flex-wrap items-center gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{taskName(job.task)}</p>
                  <p className="text-sm break-all text-muted-600">
                    {time(job.failedAt)} · {job.attempts} tries{job.about && ` · ${job.about}`}
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={busy !== undefined}
                  aria-label={`Run again: ${taskName(job.task)}, ${job.about || job.id}`}
                  onClick={() => void runAgain(job.id)}
                >
                  Run again
                </Button>
              </li>
            ))}
          </ul>
        </CardBody>
      </Card>
    </div>
  )
}
