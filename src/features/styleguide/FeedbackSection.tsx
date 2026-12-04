import { ClipboardList, Info, Users } from 'lucide-react'
import { Line, LineChart } from 'recharts'
import { Button } from '@/components/ui/Button'
import { Card, CardBody, CardFooter, CardHeader } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { IconButton } from '@/components/ui/IconButton'
import { ProgressBar } from '@/components/ui/ProgressBar'
import { Skeleton } from '@/components/ui/Skeleton'
import { StatCard } from '@/components/ui/StatCard'
import { Tooltip } from '@/components/ui/Tooltip'
import { useLanguage } from '@/context/useLanguage'
import { useToast } from '@/context/useToast'
import { Demo, Section } from './Section'

const trend = [14, 13, 11, 9, 6, 4].map((v) => ({ v }))

function Sparkline() {
  return (
    <LineChart width={96} height={40} data={trend}>
      <Line
        type="monotone"
        dataKey="v"
        stroke="var(--color-success-600)"
        strokeWidth={2}
        dot={false}
        isAnimationActive={false}
      />
    </LineChart>
  )
}

export function FeedbackSection() {
  const { toast } = useToast()
  const { t } = useLanguage()
  return (
    <Section id="feedback" title="Cards, stats and feedback">
      <Demo label="Stat cards" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard
          label="Students assessed"
          value="40"
          delta={5}
          caption="vs last test"
          icon={<Users />}
        />
        <StatCard
          label="Think 1/3 > 1/2"
          value="4"
          delta={-10}
          unit=" students"
          caption="after re-check"
          lowerIsBetter
          sparkline={<Sparkline />}
        />
        <StatCard
          label="Lesson score"
          value="78%"
          delta={0}
          unit=" pts"
          caption="same as last week"
        />
      </Demo>

      <Demo label="Card" className="block">
        <Card className="max-w-xl">
          <CardHeader
            title="Class 7B · Fractions diagnostic"
            description="Marked 3 Dec · 40 sheets"
            action={
              <Button size="sm" variant="ghost">
                {t('action.viewResults')}
              </Button>
            }
          />
          <CardBody className="space-y-4">
            <ProgressBar label="Sheets read" value={34} max={40} showValue />
            <ProgressBar
              label="Answered Q3 correctly"
              value={26}
              max={40}
              tone="accent"
              showValue
            />
            <ProgressBar
              label="Hold 'bigger denominator = bigger'"
              value={35}
              tone="danger"
              showValue
              size="sm"
            />
          </CardBody>
          <CardFooter>
            <Button variant="outline">{t('action.cancel')}</Button>
            <Button>{t('action.continue')}</Button>
          </CardFooter>
        </Card>
      </Demo>

      <Demo label="Skeleton" className="block">
        <div
          aria-busy="true"
          aria-label="Loading results"
          className="max-w-xl space-y-3 rounded-xl border border-line p-4"
        >
          <Skeleton className="h-5 w-1/2" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-5/6" />
          <div className="flex gap-3 pt-2">
            <Skeleton className="size-10 rounded-full" />
            <Skeleton className="h-10 flex-1" />
          </div>
        </div>
      </Demo>

      <Demo label="Empty state" className="block">
        <EmptyState
          icon={<ClipboardList />}
          title="No class tests yet"
          description="Print the 10-question diagnostic, give it to your class, then photograph the sheets."
          action={<Button variant="accent">{t('action.newTest')}</Button>}
        />
      </Demo>

      <Demo label="Toasts">
        <Button
          variant="outline"
          onClick={() =>
            toast({
              tone: 'success',
              title: 'Pack saved',
              description: '3 groups, 40-minute plan, 2 worksheets.',
            })
          }
        >
          Success toast
        </Button>
        <Button
          variant="outline"
          onClick={() =>
            toast({
              tone: 'error',
              title: 'Photo too blurry',
              description: 'Retake sheet 12 in better light.',
            })
          }
        >
          Error toast
        </Button>
        <Button
          variant="outline"
          onClick={() =>
            toast({
              title: 'Shared with Mrs. Sultana',
              description: 'She will see your replay in her inbox.',
            })
          }
        >
          Info toast
        </Button>
      </Demo>

      <Demo label="Tooltip (hover or focus; Esc hides)">
        <Tooltip content="Based on 40 answer sheets">
          <IconButton aria-label="About this number" icon={<Info />} variant="outline" />
        </Tooltip>
        <Tooltip content="Students who chose 1/3 in Q3" side="bottom">
          <Button variant="secondary">Hover me</Button>
        </Tooltip>
      </Demo>
    </Section>
  )
}
