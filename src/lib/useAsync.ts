import { useCallback, useEffect, useState } from 'react'

export interface AsyncState<T> {
  data: T | undefined
  error: Error | undefined
  loading: boolean
  reload: () => void
}

/**
 * Runs `load` whenever `key` changes and tracks loading / error state.
 * Usage: const { data, loading, error } = useAsync(() => getTest(id), `test:${id}`)
 */
export function useAsync<T>(load: () => Promise<T>, key: string): AsyncState<T> {
  const [nonce, setNonce] = useState(0)
  const requestKey = `${key}#${nonce}`
  const [result, setResult] = useState<{ key: string; data?: T; error?: Error }>()

  useEffect(() => {
    let cancelled = false
    load().then(
      (data) => !cancelled && setResult({ key: requestKey, data }),
      (e: unknown) =>
        !cancelled &&
        setResult({ key: requestKey, error: e instanceof Error ? e : new Error(String(e)) }),
    )
    return () => {
      cancelled = true
    }
    // `key` identifies the request; `load` is a fresh closure every render by design.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestKey])

  const reload = useCallback(() => setNonce((n) => n + 1), [])
  const current = result?.key === requestKey ? result : undefined
  return { data: current?.data, error: current?.error, loading: !current, reload }
}
