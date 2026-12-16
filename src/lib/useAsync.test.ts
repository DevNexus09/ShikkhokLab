import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { useAsync } from './useAsync'

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((r) => (resolve = r))
  return { promise, resolve }
}

describe('useAsync', () => {
  it('is loading, then gives the data', async () => {
    const { result } = renderHook(() => useAsync(() => Promise.resolve(42), 'answer'))

    expect(result.current.loading).toBe(true)
    await waitFor(() => expect(result.current.data).toBe(42))
    expect(result.current.loading).toBe(false)
    expect(result.current.error).toBeUndefined()
  })

  it('wraps a non-Error rejection in an Error', async () => {
    const { result } = renderHook(() => useAsync(() => Promise.reject('offline'), 'fail'))

    await waitFor(() => expect(result.current.error?.message).toBe('offline'))
    expect(result.current.data).toBeUndefined()
  })

  it('loads again on reload', async () => {
    const load = vi.fn().mockResolvedValueOnce('first').mockResolvedValueOnce('second')
    const { result } = renderHook(() => useAsync(load, 'k'))
    await waitFor(() => expect(result.current.data).toBe('first'))

    act(() => result.current.reload())

    await waitFor(() => expect(result.current.data).toBe('second'))
    expect(load).toHaveBeenCalledTimes(2)
  })

  it('ignores a slow answer for a key that is no longer current', async () => {
    const slow = deferred<string>()
    const { result, rerender } = renderHook(
      ({ id }) => useAsync(() => (id === 'a' ? slow.promise : Promise.resolve('b-data')), id),
      { initialProps: { id: 'a' } },
    )

    rerender({ id: 'b' })
    await waitFor(() => expect(result.current.data).toBe('b-data'))
    await act(async () => slow.resolve('a-data'))

    expect(result.current.data).toBe('b-data')
  })
})
