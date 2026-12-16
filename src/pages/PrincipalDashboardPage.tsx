import { Download, School, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorState } from '@/components/ui/ErrorState'
import { PageHeader } from '@/components/ui/PageHeader'
import { useToast } from '@/context/useToast'
import { MisconceptionHeatmap } from '@/features/principal/MisconceptionHeatmap'
import { PrincipalStatCards } from '@/features/principal/PrincipalStatCards'
import { ReadinessTable } from '@/features/principal/ReadinessTable'
import { SchoolTrendChart } from '@/features/principal/SchoolTrendChart'
import { SdgPanel } from '@/features/principal/SdgPanel'
import { downloadFile } from '@/lib/download'
import { useAsync } from '@/lib/useAsync'
import { messageOf } from '@/lib/validate'
import { exportSchoolReport, getPrincipalStats, getPrincipalSummary } from '@/services/api'

export function PrincipalDashboardPage() {
  const { toast } = useToast()
  const statsQ = useAsync(getPrincipalStats, 'principal-stats')
  const summaryQ = useAsync(getPrincipalSummary, 'principal-summary')
  const { data: stats } = statsQ
  const { data: summary } = summaryQ
  const [exporting, setExporting] = useState(false)

  async function exportReport() {
    setExporting(true)
    try {
      downloadFile(await exportSchoolReport(), 'shikkhok-lab-school-report.csv')
    } catch (e) {
      toast({ title: 'Could not export', description: messageOf(e), tone: 'error' })
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="School overview"
        subtitle={stats?.schoolName ?? 'Loading…'}
        actions={
          <Button
            variant="outline"
            iconLeft={<Download aria-hidden="true" />}
            loading={exporting}
            onClick={() => void exportReport()}
          >
            Export report
          </Button>
        }
      />
      <p className="flex items-start gap-3 rounded-xl border border-primary-200 bg-primary-50 px-4 py-3 font-medium text-primary-900">
        <ShieldCheck aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
        Principals see school-level figures, never a teacher&apos;s individual practice mistakes.
      </p>
      {statsQ.error || summaryQ.error ? (
        <ErrorState
          error={statsQ.error ?? summaryQ.error}
          onRetry={() => {
            statsQ.reload()
            summaryQ.reload()
          }}
        />
      ) : stats?.monthlyTrend.length === 0 ? (
        <EmptyState
          icon={<School />}
          title="No school figures yet"
          description={`${stats.teacherCount} teachers, ${stats.sectionCount} classes and ${stats.studentCount} students are set up. Figures are worked out every night, so they appear the day after your first class check.`}
        />
      ) : (
        <>
          <PrincipalStatCards data={summary} />
          <MisconceptionHeatmap rates={stats?.misconceptionRates} />
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <ReadinessTable
              teachers={stats?.practiceHours}
              targetHours={summary?.targetHours ?? 3}
              targetSessions={summary?.targetSessions ?? 8}
            />
            <SchoolTrendChart trend={stats?.monthlyTrend} />
          </div>
          <SdgPanel data={summary} />
        </>
      )}
    </div>
  )
}
