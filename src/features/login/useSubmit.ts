import { useState, type FormEvent } from 'react'
import { messageOf } from '@/lib/validate'

/** Form submit with a busy state and the server's message when it fails. */
export function useSubmit() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()

  async function run(action: () => Promise<void>) {
    setBusy(true)
    setError(undefined)
    try {
      await action()
    } catch (e) {
      setError(messageOf(e))
    } finally {
      setBusy(false)
    }
  }
  return { busy, error, run }
}

/** Moves focus to the first field marked invalid, once React has drawn the errors. */
export function focusInvalid(e: FormEvent<HTMLFormElement>) {
  const form = e.currentTarget
  requestAnimationFrame(() => form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus())
}
