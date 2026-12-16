import { expect, it } from 'vitest'
import { totalBy } from './spend'

it('adds up costs per label, the most expensive first', () => {
  const row = { day: '2026-12-14', schoolId: 's', calls: 1 }
  const rows = [
    { ...row, school: 'A', feature: 'sathi.v1', usd: 1 },
    { ...row, school: 'B', feature: 'read_box.v1', usd: 5 },
    { ...row, school: 'A', feature: 'read_box.v1', usd: 2 },
  ]

  expect(totalBy(rows, (r) => r.school)).toEqual([
    ['B', 5],
    ['A', 3],
  ])
})
