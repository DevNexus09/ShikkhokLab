import type { StudentGroup } from '@/types'

export const groupLabel = (groups: StudentGroup[], id: string | null) =>
  id === null ? 'Whole class' : (groups.find((g) => g.id === id)?.name ?? id)
