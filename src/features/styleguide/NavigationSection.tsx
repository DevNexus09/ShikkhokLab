import { Plus } from 'lucide-react'
import { useState } from 'react'
import { Badge } from '@/components/ui/Badge'
import { Breadcrumbs } from '@/components/ui/Breadcrumbs'
import { Button } from '@/components/ui/Button'
import { PageHeader } from '@/components/ui/PageHeader'
import { Stepper } from '@/components/ui/Stepper'
import { Tabs } from '@/components/ui/Tabs'
import { useLanguage } from '@/context/useLanguage'
import { Demo, Section } from './Section'

const steps = ['Print sheet', 'Give test', 'Upload photos', 'See results']

export function NavigationSection() {
  const [step, setStep] = useState(1)
  const { t } = useLanguage()
  return (
    <Section id="navigation" title="Navigation">
      <Demo label="Tabs (arrow keys, Home, End)" className="block">
        <Tabs
          label="Result views"
          items={[
            {
              id: 'misconceptions',
              label: 'Misconceptions',
              content: (
                <p>
                  3 misconceptions found. The biggest: 14 students think{' '}
                  <strong>1/3 &gt; 1/2</strong>.
                </p>
              ),
            },
            {
              id: 'students',
              label: 'Students',
              content: <p>40 students, 31 sheets read clearly, 9 need a retake.</p>,
            },
            {
              id: 'questions',
              label: 'Questions',
              content: <p>Q3 and Q7 had the most wrong answers.</p>,
            },
            {
              id: 'groups',
              label: 'Reteach groups',
              content: <p>Three groups suggested for tomorrow’s lesson.</p>,
            },
          ]}
        />
      </Demo>

      <Demo label="Stepper (compact under 640px)" className="block space-y-4">
        <Stepper steps={steps} current={step} label="New diagnostic progress" />
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={step === 0}
            onClick={() => setStep((s) => s - 1)}
          >
            {t('action.back')}
          </Button>
          <Button
            size="sm"
            disabled={step === steps.length - 1}
            onClick={() => setStep((s) => s + 1)}
          >
            {t('action.continue')}
          </Button>
        </div>
      </Demo>

      <Demo label="Breadcrumbs" className="block">
        <Breadcrumbs
          items={[
            { label: t('nav.find'), to: '/app/find' },
            { label: 'Class 7B · Fractions', to: '/app/find/t1' },
            { label: t('nav.reteach') },
          ]}
        />
      </Demo>

      <Demo label="Page header (actions wrap under the title on mobile)" className="block">
        <div className="rounded-xl bg-surface p-4 sm:p-6">
          <PageHeader
            breadcrumbs={
              <Breadcrumbs
                items={[{ label: t('nav.find'), to: '/app/find' }, { label: 'Class 7B' }]}
              />
            }
            title={
              <span className="flex flex-wrap items-center gap-2">
                {t('page.findResults')} <Badge tone="danger">3 misconceptions</Badge>
              </span>
            }
            subtitle="Fractions diagnostic · 40 students · marked 3 December"
            actions={
              <>
                <Button variant="outline">{t('action.print')}</Button>
                <Button variant="accent" iconLeft={<Plus />}>
                  {t('action.buildReteach')}
                </Button>
              </>
            }
          />
        </div>
      </Demo>
    </Section>
  )
}
