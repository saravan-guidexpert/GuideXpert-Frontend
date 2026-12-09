import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, renderHook } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

vi.mock('../../../../utils/adminApi', () => ({
  getUgcGenreDiscovery: vi.fn(),
  getUgcGenreQueue: vi.fn(),
  getUgcGenreWorkspace: vi.fn(),
  postUgcGenreReview: vi.fn(),
}))

import { getUgcGenreDiscovery, getUgcGenreQueue, getUgcGenreWorkspace } from '../../../../utils/adminApi'
import { useGenreWorkspaceData } from './useGenreWorkspaceData'

const answer = (label) => ({ success: true, data: { availability: 'present', label, pending: 0, sample: { pending: 0 } } })

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.clearAllMocks()
})

describe('genre workspace data', () => {
  it('a status poll that answers the previous filters does not replace the workspace of the new ones', async () => {
    vi.useFakeTimers()
    // Classification is processing, so the monitor polls the queue and the workspace every 4 seconds.
    getUgcGenreQueue.mockResolvedValue({ success: true, data: { items: [{ attemptId: 'a1', state: 'processing' }] } })
    getUgcGenreWorkspace.mockImplementation((params) => Promise.resolve(answer(params.platform || 'all')))
    getUgcGenreDiscovery.mockResolvedValue({ success: true, data: { influencers: [] } })
    const { result } = renderHook(() => useGenreWorkspaceData({ pollMonitor: true }), {
      wrapper: ({ children }) => <MemoryRouter>{children}</MemoryRouter>,
    })
    await act(() => vi.advanceTimersByTimeAsync(0))
    expect(result.current.data.label).toBe('all')

    // The next poll reads the workspace for the current (unfiltered) view and is still in flight...
    let releasePoll
    getUgcGenreWorkspace.mockImplementationOnce(() => new Promise((resolve) => { releasePoll = () => resolve(answer('all')) }))
    await act(() => vi.advanceTimersByTimeAsync(4000))
    expect(releasePoll).toBeTypeOf('function')

    // ...when the admin narrows the view to YouTube, which is read and shown.
    act(() => result.current.applyFilters({ ...result.current.filters, platform: 'youtube' }))
    await act(() => vi.advanceTimersByTimeAsync(0))
    expect(result.current.data.label).toBe('youtube')

    // The late poll answer belongs to the previous filters and must not be shown for YouTube.
    await act(async () => {
      releasePoll()
      await vi.advanceTimersByTimeAsync(0)
    })
    expect(result.current.data.label).toBe('youtube')
  })
})
