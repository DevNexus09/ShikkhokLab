import type { MentorAgreement } from '@/types'

export const mentorAgreement: MentorAgreement = {
  percent: 82,
  reviews: 14,
  trend: [
    { month: 'Jul', percent: 64 },
    { month: 'Aug', percent: 70 },
    { month: 'Sep', percent: 74 },
    { month: 'Oct', percent: 79 },
    { month: 'Nov', percent: 82 },
  ],
}

/** The note a teacher wrote when sharing a session, by its mentor status (sample data). */
export const shareNotes: Record<'pending' | 'reviewed', string> = {
  pending:
    'Rehearsed all three fraction misconceptions before tomorrow’s reteach lesson. Is the finger vote enough of a check?',
  reviewed: 'Would value your eyes on how I handle Rafi and Sabbir.',
}
