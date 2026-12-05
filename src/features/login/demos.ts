import type { Role } from '@/types'

export const DEMOS: { role: Role; label: string; to: string; hint: string }[] = [
  {
    role: 'teacher',
    label: 'Working teacher',
    to: '/app',
    hint: 'Check a class, practise a reteach, prove it worked.',
  },
  {
    role: 'newTeacher',
    label: 'New teacher / B.Ed student',
    to: '/onboarding',
    hint: 'Set up a class and rehearse with AI students.',
  },
  { role: 'mentor', label: 'Mentor', to: '/app/mentor', hint: 'Review shared practice replays.' },
  {
    role: 'principal',
    label: 'Principal',
    to: '/app/principal',
    hint: 'See progress across the school.',
  },
]
