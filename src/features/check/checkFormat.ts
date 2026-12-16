import type { BadgeTone } from '@/components/ui/Badge'
import type { TestStatus, Topic } from '@/types'

export const TOPIC_LABEL: Record<Topic, string> = {
  fractions: 'Fractions',
  decimals: 'Decimals',
  ratio: 'Ratio',
}

export const STATUS: Record<TestStatus, { label: string; tone: BadgeTone }> = {
  completed: { label: 'Results ready', tone: 'success' },
  processing: { label: 'Reading sheets', tone: 'info' },
  failed: { label: 'Needs attention', tone: 'danger' as const },
  draft: { label: 'Draft', tone: 'neutral' },
}

export const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })

export type CheckStep = 'print' | 'upload' | 'read'

/** Opens an existing test in the new-check flow at a step. */
export const checkStepPath = (testId: string, step: CheckStep): string =>
  `/app/check/new?test=${encodeURIComponent(testId)}&step=${step}`
