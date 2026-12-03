import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'

vi.mock('../../../utils/adminApi', () => ({
  getUgcOperationsOverview: vi.fn(),
  getUgcOperationsHistory: vi.fn(),
  getUgcProviderReadiness: vi.fn(),
  postUgcOperation: vi.fn(),
  getUgcOperationProgress: vi.fn(),
}))

import { getUgcOperationsHistory, getUgcOperationsOverview, getUgcProviderReadiness, postUgcOperation } from '../../../utils/adminApi'
import UgcOperationsPage from './OperationsPages'

const emptyOverview = {
  success: true,
  data: {
    totals: { trackedAccounts: 0, awaitingVerification: 0, analyticsAvailable: 0, synchronizationRows: 0 },
    accounts: [],
    historyNote: 'No operational synchronization history is stored.',
    liveExecution: 'disabled',
  },
}

function renderAt(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/ugc/admin/sync" element={<UgcOperationsPage />} />
        <Route path="/ugc/admin/settings" element={<UgcOperationsPage />} />
      </Routes>
    </MemoryRouter>
  )
}

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('UGC synchronization center', () => {
  it('shows the empty operational history and keeps execution unavailable', async () => {
    let resolveOverview
    getUgcOperationsOverview.mockReturnValue(new Promise((resolve) => { resolveOverview = resolve }))
    getUgcOperationsHistory.mockResolvedValue({ success: true, data: { history: [] } })
    renderAt('/ugc/admin/sync')
    expect(screen.getByRole('status')).toHaveTextContent('Loading synchronization status')
    resolveOverview(emptyOverview)
    expect((await screen.findAllByText('No operational synchronization history is stored.')).length).toBeGreaterThan(0)
    expect(screen.getByText('The operations response did not include an execution status. Refresh and synchronization stay unavailable.')).toBeInTheDocument()
    expect(screen.queryByText('Live synchronization is disabled. No sync, refresh, or retry action is available.')).not.toBeInTheDocument()
    expect(screen.queryByText('Account synchronization history is not exposed here. Pending, failed, and historical sync rows will appear only after a read-only operations feed exists.')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /sync now/i })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Full synchronization' })).toBeDisabled()
  })

  it('shows a blocked error without inventing history', async () => {
    getUgcOperationsOverview.mockResolvedValue({ success: false, message: 'Synchronization status is blocked.' })
    getUgcOperationsHistory.mockResolvedValue({ success: false, message: 'blocked' })
    renderAt('/ugc/admin/sync')
    expect(await screen.findByText('Synchronization status is blocked.')).toBeInTheDocument()
    expect(screen.queryByText('completed')).not.toBeInTheDocument()
  })

  it('shows stored observations separately from synchronization runs', async () => {
    getUgcOperationsOverview.mockResolvedValue({
      success: true,
      data: {
        totals: { trackedAccounts: 1, awaitingVerification: 0, analyticsAvailable: 1, synchronizationRows: 0 },
        historyNote: 'Existing observations are earlier validation samples.',
        accounts: [{
          accountId: 'a1',
          creatorName: 'Validation creator',
          platform: 'instagram',
          handle: 'example',
          state: 'partial_collection',
          verified: true,
          latestObservedAt: '2026-11-30T16:14:07.038Z',
          observationSource: 'stored_observation_without_sync_history',
          collectedCount: 5,
          providerReportedContentCount: 10,
          synchronization: null,
          blockers: ['Live execution is disabled.'],
        }],
      },
    })
    getUgcOperationsHistory.mockResolvedValue({ success: true, data: { history: [] } })
    renderAt('/ugc/admin/sync')
    expect(await screen.findByText('Stored observation. Not a synchronization run.')).toBeInTheDocument()
    expect(screen.getAllByText('Partial collection').length).toBeGreaterThan(0)
    expect(screen.getByText('No execution')).toBeInTheDocument()
  })

  it('shows provider readiness without credentials', async () => {
    getUgcProviderReadiness.mockResolvedValue({
      success: true,
      data: {
        financialDetails: 'withheld',
        liveExecution: { available: false, reason: 'Phase 6A refuses provider submission.' },
        gates: { freeCredit: { status: 'blocked' }, youtubeQuota: { status: 'blocked' } },
        instagram: { configured: true, unknownChargeBlocked: true },
        youtube: { configured: false },
        gemini: { previousHttpStatus: 503 },
        collectionOptions: [{ items: 5, available: true }, { items: 10, available: false, reason: 'The current cap is 5.' }],
      },
    })
    renderAt('/ugc/admin/settings')
    expect(await screen.findByRole('heading', { name: 'Provider readiness' })).toBeInTheDocument()
    expect(screen.getByText('An unknown provider charge is blocking new execution.')).toBeInTheDocument()
    expect(screen.getByText('The previous text check returned HTTP 503.')).toBeInTheDocument()
    expect(screen.getByText(/5 items: available/)).toBeInTheDocument()
    expect(screen.queryByText(/token|api key|\$/i)).not.toBeInTheDocument()
  })

  it('asks for confirmation before sending an authorized local operation', async () => {
    getUgcOperationsOverview.mockResolvedValue({
      success: true,
      data: {
        totals: { trackedAccounts: 1, awaitingVerification: 0, analyticsAvailable: 0, synchronizationRows: 0 },
        historyNote: 'Fixture synchronization history.',
        localExecution: { available: true },
        accounts: [{
          accountId: 'fixture-account',
          creatorName: 'Fixture creator',
          platform: 'instagram',
          handle: 'fixture.sample',
          state: 'awaiting_collection',
          verified: true,
          actions: { full_synchronization: { available: true, reason: 'Confirmation is required before the request is sent.' } },
        }],
      },
    })
    getUgcOperationsHistory.mockResolvedValue({ success: true, data: { history: [] } })
    getUgcProviderReadiness.mockResolvedValue({ success: true, data: {} })
    postUgcOperation.mockResolvedValue({ success: true, data: { status: 'accepted', requestKey: 'fixture-request', executionId: null } })
    renderAt('/ugc/admin/sync')
    fireEvent.click(await screen.findByRole('button', { name: 'Full synchronization' }))
    expect(screen.getByRole('dialog')).toHaveTextContent('fixture.sample')
    expect(postUgcOperation).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(postUgcOperation).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Full synchronization' }))
    fireEvent.click(screen.getByRole('button', { name: 'Confirm operation' }))
    expect(await screen.findByText(/Accepted/)).toBeInTheDocument()
    expect(postUgcOperation).toHaveBeenCalledTimes(1)
  })
})
