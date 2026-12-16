import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getCheckResults, getTests } from './mockApi'

const MAX_DELAY_MS = 900

beforeEach(() => vi.useFakeTimers())
afterEach(() => {
  vi.useRealTimers()
  window.history.replaceState(null, '', '/')
})

/** Runs the mock's artificial delay. The handler is attached first so a rejection is never unhandled. */
async function settle<T>(promise: Promise<T>): Promise<T> {
  const outcome = promise.then(
    (value) => ({ ok: true as const, value }),
    (error: unknown) => ({ ok: false as const, error }),
  )
  await vi.advanceTimersByTimeAsync(MAX_DELAY_MS)
  const result = await outcome
  if (!result.ok) throw result.error
  return result.value
}

describe('mockApi', () => {
  it('keeps the headline story number: 14 of 40 in 7A hold FR-01', async () => {
    const results = await settle(getCheckResults('t-7a-fractions'))
    const fr01 = results.summary.find((s) => s.misconception.id === 'FR-01')

    expect(fr01?.count).toBe(14)
    expect(results.section.students).toHaveLength(40)
  })

  it('rejects with the not-found message the backend must match', async () => {
    const result = settle(getCheckResults('t-missing')).catch((e: unknown) => e)

    expect(await result).toEqual(new Error('Test "t-missing" was not found.'))
  })

  it('fails every call when ?demoError=1 is in the URL', async () => {
    window.history.replaceState(null, '', '/?demoError=1')
    const result = settle(getTests()).catch((e: unknown) => e)

    expect(await result).toEqual(new Error('Sample data could not be loaded.'))
  })
})
