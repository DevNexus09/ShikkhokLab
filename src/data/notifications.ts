import type { AppNotification } from '@/types'

export const notifications: AppNotification[] = [
  {
    id: 'n1',
    title: 'Sultana Begum reviewed your practice session 3',
    time: '2h ago',
    unread: true,
  },
  { id: 'n2', title: '7A Fractions re-check is ready to run', time: 'Yesterday', unread: true },
  {
    id: 'n3',
    title: 'New entry in the Misconception Bank: FR-05',
    time: '3 days ago',
    unread: false,
  },
]
