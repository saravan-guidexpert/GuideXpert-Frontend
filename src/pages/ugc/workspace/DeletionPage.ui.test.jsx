import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

vi.mock('../../../utils/adminApi', () => ({
  getUgcAccountLifecycleDashboard: vi.fn(),
  listUgcLifecycleAccounts: vi.fn(),
  listUgcAccountDeletionHistory: vi.fn(),
  listUgcPendingAccountDeletions: vi.fn(),
  advanceUgcAccountDeletion: vi.fn(),
  getUgcStatus: vi.fn(),
  listUgcDeletionRequests: vi.fn(),
  createUgcDeletionRequest: vi.fn(),
  processUgcDeletionRequest: vi.fn(),
}))

import {
  getUgcAccountLifecycleDashboard,
  getUgcStatus,
  listUgcAccountDeletionHistory,
  listUgcPendingAccountDeletions,
  advanceUgcAccountDeletion,
  listUgcDeletionRequests,
  listUgcLifecycleAccounts,
  processUgcDeletionRequest,
} from '../../../utils/adminApi'
import DeletionPage from './DeletionPage'

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.clearAllMocks()
})

describe('UGC deletion requests', () => {
  function mockWorkspace() {
    listUgcPendingAccountDeletions.mockResolvedValue({ success: true, data: { deletions: [] } })
    getUgcAccountLifecycleDashboard.mockResolvedValue({ success: true, data: { counts: {} } })
    listUgcLifecycleAccounts.mockResolvedValue({ success: true, data: { accounts: [], page: 1, pages: 0, total: 0 } })
    listUgcAccountDeletionHistory.mockResolvedValue({ success: true, data: { deletions: [] } })
    getUgcStatus.mockResolvedValue({ success: true, data: { operator: { role: 'Administrator' } } })
  }

  it('shows verification required and does not render a channel handle', async () => {
    mockWorkspace()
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
    fireEvent.click(await screen.findByRole('tab', { name: 'Privacy requests' }))
    expect(await screen.findByText('Verification required')).toBeTruthy()
    expect(screen.getByText(/administrator who registered a creator is not the YouTube channel owner/i)).toBeTruthy()
    expect(screen.queryByText('@adityamusic')).toBeNull()
    expect(screen.queryByText('37100000')).toBeNull()
  })

  it('keeps processing blocked when subject verification is unresolved', async () => {
    mockWorkspace()
    listUgcDeletionRequests.mockResolvedValue({
      success: true,
      data: { requests: [{ requestKey: 'req-1', displayStatus: 'overdue', status: 'verification_required', recordedAt: '2026-12-02T00:00:00.000Z', dueAt: '2026-12-09T00:00:00.000Z', platform: 'youtube', accountId: 'account-1' }] },
    })
    processUgcDeletionRequest.mockResolvedValue({
      success: false,
      message: 'The YouTube channel owner cannot be verified from the registering administrator. Stored data was not deleted.',
    })
    render(<MemoryRouter><DeletionPage /></MemoryRouter>)
    fireEvent.click(await screen.findByRole('tab', { name: 'Privacy requests' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Review processing' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Review request' }))
    expect((await screen.findByRole('alert')).textContent).toMatch(/Stored data was not deleted/)
    expect(processUgcDeletionRequest).toHaveBeenCalledWith('req-1')
  })

  it('polls deletion progress without advancing jobs from the browser', async () => {
    mockWorkspace()
    getUgcStatus.mockResolvedValue({ success: true, data: { operator: { role: 'Super Admin' } } })
    listUgcPendingAccountDeletions.mockResolvedValue({
      success: true,
      data: { deletions: [{ id: 'deletion-1', status: 'processing' }] },
    })

    render(<MemoryRouter><DeletionPage /></MemoryRouter>)

    expect(await screen.findByText(/1 deletion in the recoverable processing queue/i)).toBeTruthy()
    await waitFor(() => expect(listUgcPendingAccountDeletions).toHaveBeenCalled())
    expect(advanceUgcAccountDeletion).not.toHaveBeenCalled()
  })

  it('refreshes history and counters when the last pending deletion completes', async () => {
    vi.useFakeTimers()
    mockWorkspace()
    listUgcPendingAccountDeletions.mockResolvedValue({
      success: true, data: { deletions: [{ id: 'deletion-1', status: 'processing' }] },
    })
    render(<MemoryRouter><DeletionPage /></MemoryRouter>)
    fireEvent.click(screen.getByRole('tab', { name: 'Deletion history' }))
    await act(async () => vi.advanceTimersByTimeAsync(0))
    expect(screen.getByText(/1 deletion in the recoverable processing queue/i)).toBeTruthy()
    expect(screen.getByText('No account deletions recorded.')).toBeTruthy()

    listUgcPendingAccountDeletions.mockResolvedValue({ success: true, data: { deletions: [] } })
    listUgcAccountDeletionHistory.mockResolvedValue({
      success: true, data: { deletions: [{ id: 'deletion-1', reference: 'AD-COMPLETE', status: 'completed' }] },
    })
    getUgcAccountLifecycleDashboard.mockResolvedValue({ success: true, data: { counts: { permanentlyDeleted: 1 } } })

    await act(async () => vi.advanceTimersByTimeAsync(4000))
    expect(screen.getByText('AD-COMPLETE')).toBeTruthy()
    expect(screen.getByText('Permanently deleted').parentElement.querySelector('strong').textContent).toBe('1')
    expect(screen.queryByText(/recoverable processing queue/i)).toBeNull()
    expect(advanceUgcAccountDeletion).not.toHaveBeenCalled()
  })

})
