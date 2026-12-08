import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { postUgcComparisonAi, postUgcComparisonRefresh } from './adminApi'

// adminApi is not mocked: only fetch is, so the request it builds is what gets checked.
describe('UGC comparison AI requests', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, status: 200, json: async () => ({}) })))
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  const calls = [
    ['postUgcComparisonAi', postUgcComparisonAi, { ids: ['a', 'b'] }, '/comparisons/ai', '{"ids":["a","b"]}'],
    ['postUgcComparisonRefresh', postUgcComparisonRefresh, 'run 1', '/comparisons/history/run%201/refresh', '{}'],
  ]

  it.each(calls)('%s sends a POST with its body and signal', async (_name, call, input, path, body) => {
    const { signal } = new AbortController()

    const result = await call(input, 'test-token', { signal })

    expect(result.success).toBe(true)
    expect(fetch).toHaveBeenCalledTimes(1)
    const [url, request] = fetch.mock.calls[0]
    expect(url.endsWith(`/admin/ugc/analytics${path}`)).toBe(true)
    expect(request.method).toBe('POST')
    expect(request.body).toBe(body)
    expect(request.signal).toBe(signal)
  })
})
