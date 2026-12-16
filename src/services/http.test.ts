import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError, onSignedOut, request, streamEvents } from './http'

function respondWith(status: number, body: unknown) {
  const fetchMock = vi.fn().mockResolvedValue(
    new Response(JSON.stringify(body), {
      status,
      headers: { 'content-type': 'application/json' },
    }),
  )
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

afterEach(() => vi.unstubAllGlobals())

describe('request', () => {
  it('returns the data from the response envelope', async () => {
    respondWith(200, { data: { id: 't-1' } })

    await expect(request('/tests/t-1')).resolves.toEqual({ id: 't-1' })
  })

  it('sends cookies, JSON bodies and the CSRF token to /api/v1', async () => {
    document.cookie = 'shikkhok_csrf=abc123'
    const fetchMock = respondWith(200, { data: { ok: true } })

    await request('/sathi/messages', {
      method: 'POST',
      body: { question: 'Hi' },
    })

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe('/api/v1/sathi/messages')
    expect(init.credentials).toBe('include')
    expect(init.body).toBe('{"question":"Hi"}')
    expect(init.headers).toEqual({
      'content-type': 'application/json',
      'x-csrf-token': 'abc123',
      'idempotency-key': expect.any(String) as string,
    })
  })

  it('sends a write again with the same key when the connection drops', async () => {
    vi.useFakeTimers()
    document.cookie = 'shikkhok_csrf=abc123'
    const fetchMock = respondWith(200, { data: 'done' })
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'))

    const answer = request('/practise/sessions', { method: 'POST' })
    await vi.runAllTimersAsync()

    await expect(answer).resolves.toBe('done')
    const keys = fetchMock.mock.calls.map(
      (call) => (call[1] as { headers: Record<string, string> }).headers['idempotency-key'],
    )
    expect(keys).toHaveLength(2)
    expect(keys[0]).toBe(keys[1])
    vi.useRealTimers()
  })

  it('does not repeat a write before sign-in, or one the server refused', async () => {
    const refused = respondWith(409, { error: { code: 'no_photos', message: 'Add a photo.' } })
    await expect(request('/tests/t/process', { method: 'POST' })).rejects.toThrow('Add a photo.')
    document.cookie = 'shikkhok_csrf=; max-age=0'
    const offline = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'))
    vi.stubGlobal('fetch', offline)
    await expect(request('/auth/otp/request', { method: 'POST' })).rejects.toThrow('Could not')

    expect(refused).toHaveBeenCalledTimes(1)
    expect(offline).toHaveBeenCalledTimes(1)
  })

  it('throws the server error message and code', async () => {
    respondWith(404, { error: { code: 'not_found', message: 'Test "t-x" was not found.' } })

    const error = await request('/tests/t-x').catch((e: unknown) => e)

    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({
      code: 'not_found',
      status: 404,
      message: 'Test "t-x" was not found.',
    })
  })

  it('gives a plain message when the body is not our error format', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('Bad Gateway', { status: 502 })))

    await expect(request('/tests')).rejects.toMatchObject({ code: 'http_error', status: 502 })
  })

  it('reports a network failure without leaking details', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))

    await expect(request('/tests')).rejects.toMatchObject({
      code: 'network_error',
      message: 'Could not reach the server. Check your connection and try again.',
    })
  })

  it('puts streamed events together, wherever the pieces are cut', async () => {
    const sent = new TextEncoder().encode('data: {"t":"১/২"}\n\n: ping\n\ndata: {"t":"b"}\n\n')
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        for (const byte of sent) controller.enqueue(Uint8Array.of(byte))
        controller.close()
      },
    })
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(body)))
    const got: unknown[] = []

    await streamEvents('/sathi/messages', {}, (e) => got.push(e))

    expect(got).toEqual([{ t: '১/২' }, { t: 'b' }])
  })

  it('reports the end of the session, but not a wrong password', async () => {
    const ended = vi.fn()
    const stop = onSignedOut(ended)

    respondWith(401, { error: { code: 'invalid_credentials', message: 'No.' } })
    await request('/auth/login', { method: 'POST' }).catch(() => undefined)
    expect(ended).not.toHaveBeenCalled()

    respondWith(401, { error: { code: 'unauthenticated', message: 'Please log in.' } })
    await request('/tests').catch(() => undefined)
    expect(ended).toHaveBeenCalledOnce()
    stop()
  })
})
