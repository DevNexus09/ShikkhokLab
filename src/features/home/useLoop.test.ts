import { describe, expect, it } from 'vitest'
import type { ReCheck, TestSummary } from '@/types'
import { loopSteps } from './useLoop'

const test = { id: 't-1' } as TestSummary
const done = { status: 'results-in' } as ReCheck
const statuses = (...args: Parameters<typeof loopSteps>) => loopSteps(...args).map((s) => s.status)

describe('loopSteps', () => {
  it('points at the first step that is not done', () => {
    expect(statuses(test, 0, 'none', undefined)).toEqual(['done', 'active', 'todo', 'todo'])
    expect(statuses(test, 2, 'generating', undefined)).toEqual(['done', 'done', 'active', 'todo'])
    expect(statuses(test, 0, 'ready', undefined)).toEqual(['done', 'active', 'done', 'todo'])
    expect(statuses(test, 1, 'ready', done)).toEqual(['done', 'done', 'done', 'done'])
  })
})
