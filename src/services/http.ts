/**
 * The only place the frontend talks to the network: our own API, and the signed storage addresses it
 * hands out for uploads.
 */

export const API_BASE = `${import.meta.env.VITE_API_BASE ?? ''}/api/v1`
const CSRF_COOKIE = 'shikkhok_csrf'
const SIGNED_OUT = 'shikkhok:signed-out'

export class ApiError extends Error {
  readonly code: string
  readonly status: number

  constructor(message: string, code: string, status: number) {
    super(message)
    this.name = 'ApiError'
    this.code = code
    this.status = status
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'
  body?: unknown
}

function errorBody(payload: unknown): { code?: string; message?: string } | undefined {
  if (typeof payload !== 'object' || payload === null || !('error' in payload)) return undefined
  const { error } = payload as { error: unknown }
  return typeof error === 'object' && error !== null
    ? (error as { code?: string; message?: string })
    : undefined
}

/** The server checks that writes carry this cookie's value, which other sites cannot read. */
function csrfHeader(): Record<string, string> {
  const cookie = document.cookie.split('; ').find((c) => c.startsWith(`${CSRF_COOKIE}=`))
  return cookie ? { 'x-csrf-token': cookie.slice(CSRF_COOKIE.length + 1) } : {}
}

/** Calls back when the server says the session is over. Returns a function that stops listening. */
export function onSignedOut(callback: () => void): () => void {
  window.addEventListener(SIGNED_OUT, callback)
  return () => window.removeEventListener(SIGNED_OUT, callback)
}

const RETRY_MS = [1000, 3000]
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/**
 * A POST whose answer got lost is sent again. The key makes the server run it once and give the
 * first answer again (backend/app/idempotency.py).
 */
async function send(path: string, options: RequestOptions): Promise<Response> {
  if (options.method !== 'POST') return sendOnce(path, options)
  // The server keeps keys per session, so before sign-in nothing is repeated (a second SMS code, say).
  // randomUUID does not exist on plain http pages.
  const key = 'x-csrf-token' in csrfHeader() ? globalThis.crypto?.randomUUID?.() : undefined
  for (const ms of key ? RETRY_MS : []) {
    try {
      return await sendOnce(path, options, key)
    } catch (error) {
      const lost =
        error instanceof ApiError && ['network_error', 'in_progress'].includes(error.code)
      if (!lost) throw error
      await pause(ms)
    }
  }
  return sendOnce(path, options, key)
}

async function sendOnce(
  path: string,
  { method = 'GET', body }: RequestOptions,
  key?: string,
): Promise<Response> {
  let res: Response
  try {
    res = await fetch(API_BASE + path, {
      method,
      credentials: 'include',
      headers: {
        ...(method === 'GET' ? {} : csrfHeader()),
        ...(body === undefined ? {} : { 'content-type': 'application/json' }),
        ...(key ? { 'idempotency-key': key } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new ApiError(
      'Could not reach the server. Check your connection and try again.',
      'network_error',
      0,
    )
  }
  if (!res.ok) {
    const error = errorBody(await res.json().catch(() => undefined))
    if (error?.code === 'unauthenticated') window.dispatchEvent(new Event(SIGNED_OUT))
    throw new ApiError(
      error?.message ?? `The server could not handle this request (${res.status}).`,
      error?.code ?? 'http_error',
      res.status,
    )
  }
  return res
}

/** Calls /api/v1{path} and returns its `data`. Throws ApiError with a message safe to show. */
export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const payload: unknown = await (await send(path, options)).json().catch(() => undefined)
  return (payload as { data: T }).data
}

/** For endpoints that answer with a file. */
export async function requestFile(path: string, options: RequestOptions = {}): Promise<Blob> {
  return (await send(path, options)).blob()
}

/** Sends a file to a signed upload address from the API. No cookies go along. */
export async function putFile(url: string, file: Blob): Promise<void> {
  let res: Response
  try {
    res = await fetch(url, {
      method: 'PUT',
      credentials: 'omit',
      headers: { 'content-type': file.type },
      body: file,
    })
  } catch {
    throw new ApiError('The upload was interrupted.', 'network_error', 0)
  }
  if (!res.ok)
    throw new ApiError(`The file was not accepted (${res.status}).`, 'upload_failed', res.status)
}

/** Posts a question and calls back for each server-sent piece of the answer, until it ends. */
export async function streamEvents<T>(
  path: string,
  body: unknown,
  onData: (data: T) => void,
): Promise<void> {
  const res = await send(path, { method: 'POST', body })
  const reader = res.body!.pipeThrough(new TextDecoderStream()).getReader()
  let buffer = ''
  for (;;) {
    const { done, value } = await reader.read()
    buffer += value ?? ''
    const lines = buffer.split(/\r?\n/)
    buffer = done ? '' : lines.pop()!
    for (const line of lines)
      if (line.startsWith('data:')) onData(JSON.parse(line.slice('data:'.length)) as T)
    if (done) return
  }
}

/** Server-sent events. The browser reconnects by itself and misses none. Returns a stop function. */
export function watchEvents<T>(path: string, onData: (data: T) => void): () => void {
  const source = new EventSource(API_BASE + path, { withCredentials: true })
  source.onmessage = (e: MessageEvent<string>) => onData(JSON.parse(e.data) as T)
  return () => source.close()
}
