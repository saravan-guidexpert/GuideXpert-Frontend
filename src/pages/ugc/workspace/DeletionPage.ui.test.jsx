import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

vi.mock('../../../utils/adminApi', () => ({
  listUgcDeletionRequests: vi.fn(),
  createUgcDeletionRequest: vi.fn(),
  processUgcDeletionRequest: vi.fn(),
}))

import { listUgcDeletionRequests, processUgcDeletionRequest } from '../../../utils/adminApi'
import DeletionPage from './DeletionPage'

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('UGC deletion requests', () => {
  it('shows verification required and does not render a channel handle', async () => {
    listUgcDeletionRequests.mockResolvedValue({
      success: true,
      data: {
        note: 'An administrator who registered a creator is not the YouTube channel owner.',
        requests: [{
          requestKey: 'req-1',
          displayStatus: 'verification_required',
          status: 'verification_required',
          recordedAt: '2026-12-02T00:00:00.000Z',
          dueAt: '2026-12-09T00:00:00.000Z',
          platform: 'youtube',
          accountId: 'account-1',
        }],
      },
    })
    render(<MemoryRouter><DeletionPage /></MemoryRouter>)
    expect(await screen.findByText('Verification required')).toBeTruthy()
    expect(screen.getByText(/does not delete the channel/i)).toBeTruthy()
    expect(screen.queryByText('@adityamusic')).toBeNull()
    expect(screen.queryByText('37100000')).toBeNull()
  })

  it('keeps processing blocked when subject verification is unresolved', async () => {
    listUgcDeletionRequests.mockResolvedValue({
      success: true,
      data: { requests: [{ requestKey: 'req-1', displayStatus: 'overdue', status: 'verification_required', recordedAt: '2026-12-02T00:00:00.000Z', dueAt: '2026-12-09T00:00:00.000Z', platform: 'youtube', accountId: 'account-1' }] },
    })
    processUgcDeletionRequest.mockResolvedValue({
      success: false,
      message: 'The YouTube channel owner cannot be verified from the registering administrator. Stored data was not deleted.',
    })
    window.confirm = () => true
    render(<MemoryRouter><DeletionPage /></MemoryRouter>)
    fireEvent.click(await screen.findByRole('button', { name: 'Review processing' }))
    expect((await screen.findByRole('alert')).textContent).toMatch(/Stored data was not deleted/)
    expect(processUgcDeletionRequest).toHaveBeenCalledWith('req-1')
  })
})
