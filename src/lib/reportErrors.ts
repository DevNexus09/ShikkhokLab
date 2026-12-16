import { reportError } from '@/services/api'

const MAX_REPORTS = 5 // per page load: an error in a loop is one problem, not thousands
let sent = 0

/** Failed requests were shown to the user already, and the server knows about its own errors. */
const isExpected = (error: unknown) => error instanceof Error && error.name === 'ApiError'

export function report(error: unknown): void {
  if (isExpected(error) || sent >= MAX_REPORTS) return
  sent += 1
  if (error instanceof Error) reportError(`${error.name}: ${error.message}`, error.stack)
  else reportError(String(error))
}

/** Errors outside React: event handlers, timers and forgotten promises. */
export function watchForErrors(): void {
  window.addEventListener('error', (e) => report(e.error ?? e.message))
  window.addEventListener('unhandledrejection', (e) => report(e.reason))
}
