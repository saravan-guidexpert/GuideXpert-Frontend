import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getUgcAnalyticsOverview, listUgcAnalyticsCreators, postUgcComparisonAi, postUgcComparisonRefresh } from './adminApi'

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

describe('UGC error responses', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  const failWith = (status, body) => vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status, json: async () => body })))

  it('shows the server message with its request reference and keeps the code', async () => {
    failWith(503, { success: false, code: 'ugc_db_timeout', message: 'The data took too long to load.', requestId: 'req-12345678' })
    const result = await getUgcAnalyticsOverview('token')
    expect(result.success).toBe(false)
    expect(result.status).toBe(503)
    expect(result.code).toBe('ugc_db_timeout')
    expect(result.requestId).toBe('req-12345678')
    expect(result.message).toBe('The data took too long to load. (Reference: req-12345678)')
  })

  it('ignores an unsafe request reference and never invents one', async () => {
    failWith(500, { success: false, code: 'ugc_error', message: 'The request could not be completed.', requestId: '<script>alert(1)</script>' })
    const unsafe = await getUgcAnalyticsOverview('token')
    expect(unsafe.message).toBe('The request could not be completed.')
    expect(unsafe.requestId).toBeUndefined()
    failWith(500, { success: false, message: 'The request could not be completed.' })
    expect((await getUgcAnalyticsOverview('token')).message).toBe('The request could not be completed.')
  })

  it('malformed query values are sent as single values only', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, status: 200, json: async () => ({}) })))
    await listUgcAnalyticsCreators({ q: ['a', 'b'], page: 2 }, 'token')
    const [url] = fetch.mock.calls[0]
    expect(url.includes('q=a%2Cb') || url.includes('q=a,b')).toBe(true)
    expect(url.match(/q=/g).length).toBe(1)
  })
})

describe('AI comparison failure body', () => {
  afterEach(() => vi.unstubAllGlobals())
  it('keeps the expenditure flag reachable on a failed request', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 409, json: async () => ({ success: false, code: 'submission_unknown', message: 'Outcome unknown.', mayIncurAiExpenditure: true }) })))
    const result = await postUgcComparisonAi({ ids: ['a', 'b'] }, 'token')
    expect(result.success).toBe(false)
    expect(result.data.mayIncurAiExpenditure).toBe(true)
  })
})
