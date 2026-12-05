import type { KeyMomentType } from '@/types'

export const MOMENT_STYLE: Record<KeyMomentType, { label: string; dot: string }> = {
  breakthrough: { label: 'Breakthrough', dot: 'bg-success-500' },
  'good-question': { label: 'Good question', dot: 'bg-info-500' },
  'missed-chance': { label: 'Missed chance', dot: 'bg-danger-500' },
  'left-out': { label: 'Student left out', dot: 'bg-warning-500' },
}

export const turnDomId = (turnId: string) => `turn-${turnId}`
