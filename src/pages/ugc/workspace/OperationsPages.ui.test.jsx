import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'

vi.mock('../../../utils/adminApi', () => ({
  getUgcOperationsOverview: vi.fn(),
  getUgcOperationsHistory: vi.fn(),
  getUgcProviderReadiness: vi.fn(),
  postUgcOperation: vi.fn(),
  putUgcAutomationAccount: vi.fn(),
  getUgcOperationProgress: vi.fn(),
  getUgcAnalyticsAccount: vi.fn(),
  getUgcClassificationStatus: vi.fn(),
}))

import { getUgcClassificationStatus, getUgcOperationsHistory, getUgcOperationsOverview, getUgcProviderReadiness, postUgcOperation, putUgcAutomationAccount } from '../../../utils/adminApi'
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

function classificationStatus(overrides = {}) {
  return {
    financialsIncluded: true,
    automatic: { authority: 'unrestricted', spendable: true, emergencyPaused: false, aiComparison: { runsAutomatically: false } },
    pipeline: { pendingMediaHandoffs: 2, pendingClassifications: 1, successful: 5, failed: 1, insufficientEvidence: 3, ambiguousSubmissions: 0 },
    delayed: {
      statuses: [
        { code: 'queued', label: 'Queued for classification', count: 1 },
        { code: 'media_expired', label: 'Media expired', count: 2 },
        { code: 'unsupported_duration', label: 'Unsupported duration', count: 1 },
        { code: 'insufficient_evidence', label: 'Insufficient evidence', count: 3 },
      ],
      mediaRecovery: 'Expired media is recovered by a deduplicated retrieval.',
      startsRetrieval: false,
    },
    audioEvidence: { withSpokenText: 2, receivedEmpty: 1, noSpeechRequired: 1, noAudio: 0, failedOrMissing: 0, unrecorded: 1 },
    recentAttempts: [{ platform: 'instagram', status: 'classified', modelCalled: true, chargeState: 'confirmed_usage', ambiguous: false, updatedAt: '2026-12-04T05:00:00.000Z' }],
    expenditure: {
      month: { confirmedUsd: 0.00105992, estimatedUsd: 0.0045, unresolvedUsd: 0, totalUsd: 0.00555992 },
      today: { totalUsd: 0.0012, classificationRequests: 3, transcriptionRequests: 2 },
      costPerContentUsd: 0.0011,
    },
    ...overrides,
  }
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
        instagram: { configured: true, unknownChargeCount: 2 },
        youtube: { configured: false },
        gemini: { previousHttpStatus: 503 },
        collectionOptions: [{ items: 5, available: true }, { items: 10, available: false, reason: 'The current cap is 5.' }],
      },
    })
    getUgcClassificationStatus.mockResolvedValue({ success: true, data: { ...classificationStatus(), financialsIncluded: false, expenditure: undefined } })
    renderAt('/ugc/admin/settings')
    expect(await screen.findByRole('heading', { name: /Provider control center/i })).toBeInTheDocument()
    expect(screen.getByText('2 listed for reconciliation. They do not block work.')).toBeInTheDocument()
    expect(screen.getByText('The previous text check returned HTTP 503.')).toBeInTheDocument()
    expect(screen.getByText('Latest 5 posts')).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: 'Automation settings' }).length).toBeGreaterThan(0)
    expect(screen.queryByText(/authoriz|pilot|budget|ceiling/i)).not.toBeInTheDocument()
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
    expect(await screen.findByText('Accepted. The request returned before provider collection finished.')).toBeInTheDocument()
    expect(screen.getByText('Accepted. Waiting for the dispatcher.')).toBeInTheDocument()
    expect(postUgcOperation).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('button', { name: 'Full synchronization' })).toBeDisabled()
    expect(screen.getAllByText('A synchronization is already active for this account.').length).toBeGreaterThan(0)
  })

  it('keeps the last successful synchronization when a later attempt is cancelled', async () => {
    getUgcOperationsOverview.mockResolvedValue({
      success: true,
      data: {
        totals: { trackedAccounts: 1, awaitingVerification: 0, analyticsAvailable: 1, synchronizationRows: 2 },
        localExecution: { available: true, code: 'available', reason: 'A local administrator with an active authorization can request one bounded operation.' },
        accounts: [{
          accountId: 'acct-1',
          creatorName: 'Venkat',
          platform: 'instagram',
          handle: '___venkat.__.32',
          state: 'partial_collection',
          verified: true,
          latestObservedAt: '2026-12-03T06:48:57.000Z',
          synchronization: {
            id: 'sync-cancelled',
            status: 'cancelled',
            scope: 'full',
            completedAt: '2026-12-03T06:39:16.825Z',
          },
          policy: { lastSucceededAt: '2026-12-02T18:42:16.761Z', enabled: true },
          authorization: { required: false, active: false, code: 'local_execution_inactive', reason: 'Local execution is inactive.' },
          actions: { full_synchronization: { available: false, reason: 'Local execution is inactive.' } },
        }],
      },
    })
    getUgcOperationsHistory.mockResolvedValue({
      success: true,
      data: {
        history: [
          { id: 'sync-cancelled', accountId: 'acct-1', status: 'cancelled', scope: 'full', platform: 'instagram', completedAt: '2026-12-03T06:39:16.825Z', error: { code: 'media_unavailable' } },
          { id: 'sync-done', accountId: 'acct-1', status: 'completed', scope: 'full', platform: 'instagram', completedAt: '2026-12-02T18:42:16.761Z', error: { code: null } },
        ],
      },
    })
    getUgcProviderReadiness.mockResolvedValue({ success: true, data: {} })
    renderAt('/ugc/admin/sync')
    expect((await screen.findAllByText('3 Dec 2026, 12:12 am')).length).toBeGreaterThan(0)
    expect(screen.queryByText('No completed synchronization')).not.toBeInTheDocument()
    expect(screen.getByText(/Latest attempt Cancelled/)).toBeInTheDocument()
    expect(screen.getAllByText('Local execution is inactive.').length).toBeGreaterThan(0)
    expect(screen.getAllByText('media_unavailable').length).toBeGreaterThan(0)
    expect(screen.getByRole('button', { name: 'Full synchronization' })).toBeDisabled()
    expect(screen.getAllByText('Cancelled').length).toBeGreaterThan(0)
    expect(screen.getByText('Completed')).toBeInTheDocument()
  })

  it('shows an active server synchronization and disables conflicting operations', async () => {
    getUgcOperationsOverview.mockResolvedValue({
      success: true,
      data: {
        totals: { trackedAccounts: 1, awaitingVerification: 0, analyticsAvailable: 1, synchronizationRows: 1 },
        localExecution: { available: true },
        accounts: [{
          accountId: 'acct-1',
          creatorName: 'Venkat',
          platform: 'instagram',
          handle: '___venkat.__.32',
          verified: true,
          synchronization: { id: 'sync-live', status: 'awaiting_provider', scope: 'full', completedAt: null },
          policy: { lastSucceededAt: '2026-12-02T18:42:16.761Z' },
          actions: {
            verify: { available: true },
            full_synchronization: { available: true, reason: 'Confirmation is required before the request is sent.' },
          },
        }],
      },
    })
    getUgcOperationsHistory.mockResolvedValue({
      success: true,
      data: { history: [{ id: 'sync-live', accountId: 'acct-1', status: 'awaiting_provider', scope: 'full', platform: 'instagram', completedAt: null }] },
    })
    getUgcProviderReadiness.mockResolvedValue({ success: true, data: {} })
    renderAt('/ugc/admin/sync')
    expect(await screen.findByText('Running. Waiting for the dispatcher.')).toBeInTheDocument()
    expect(screen.getByText('3 Dec 2026, 12:12 am')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Full synchronization' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Verify account' })).toBeDisabled()
    expect(screen.getAllByText('A synchronization is already active for this account.').length).toBeGreaterThan(0)
  })

  it('shows automatic collection off and lets a manager turn it on', async () => {
    getUgcOperationsOverview.mockResolvedValue({
      success: true,
      data: {
        totals: { trackedAccounts: 1, awaitingVerification: 0, analyticsAvailable: 1, synchronizationRows: 1 },
        localExecution: { available: true },
        accounts: [{
          accountId: 'fixture-account',
          creatorName: 'Fixture creator',
          platform: 'instagram',
          handle: 'example',
          verified: true,
          synchronization: null,
          authorization: { required: false, active: true, code: 'not_required', reason: 'No authorization is needed.' },
          schedule: { automatic: 'disabled', maxContentItems: 5, nextEligibleAt: null, manageable: true },
        }],
      },
    })
    getUgcOperationsHistory.mockResolvedValue({ success: true, data: { history: [] } })
    getUgcProviderReadiness.mockResolvedValue({ success: true, data: {} })
    putUgcAutomationAccount.mockResolvedValue({ success: true, data: {} })
    renderAt('/ugc/admin/sync')
    expect(await screen.findByText('Off', { selector: 'dd' })).toBeInTheDocument()
    expect(screen.getByText('6:00 AM and 4:00 PM IST')).toBeInTheDocument()
    expect(screen.queryByText(/No authorization is needed/)).not.toBeInTheDocument()
    expect(screen.queryByText(/remaining occurrences|authorization expiry/i)).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Turn on automatic collection' }))
    await waitFor(() => expect(putUgcAutomationAccount).toHaveBeenCalledWith('fixture-account', { enabled: true, paused: false }))
  })

  it('shows a paused schedule and resumes it', async () => {
    getUgcOperationsOverview.mockResolvedValue({
      success: true,
      data: {
        totals: { trackedAccounts: 1, awaitingVerification: 0, analyticsAvailable: 1, synchronizationRows: 1 },
        localExecution: { available: false },
        accounts: [{
          accountId: 'fixture-account',
          creatorName: 'Fixture creator',
          platform: 'instagram',
          handle: 'example',
          verified: true,
          synchronization: { id: 'fixture-sync', status: 'pending', scope: 'full', intent: 'scheduled' },
          schedule: {
            automatic: 'paused',
            maxContentItems: 5,
            nextEligibleAt: '2026-12-05T02:15:00.000Z',
            lastAttemptedAt: '2026-12-04T02:15:00.000Z',
            lastSucceededAt: '2026-12-03T02:15:00.000Z',
            manageable: true,
          },
        }],
      },
    })
    getUgcOperationsHistory.mockResolvedValue({
      success: true,
      data: { history: [{ id: 'fixture-sync', accountId: 'fixture-account', status: 'pending', scope: 'full', platform: 'instagram', intent: 'scheduled', completedAt: null }] },
    })
    getUgcProviderReadiness.mockResolvedValue({ success: true, data: {} })
    putUgcAutomationAccount.mockResolvedValue({ success: true, data: {} })
    renderAt('/ugc/admin/sync')
    expect(await screen.findByText('Paused', { selector: 'dd' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Resume automatic collection' }))
    await waitFor(() => expect(putUgcAutomationAccount).toHaveBeenCalledWith('fixture-account', { paused: false }))
    expect(screen.getAllByText('Pending').length).toBeGreaterThan(0)
  })
})

describe('automatic genre classification panel', () => {
  const readiness = { success: true, data: { liveExecution: { available: false }, gates: {}, instagram: {}, youtube: {}, gemini: {}, collectionOptions: [] } }

  it('shows the automation state, pipeline, audio coverage, informational spend and attempts', async () => {
    getUgcProviderReadiness.mockResolvedValue(readiness)
    getUgcClassificationStatus.mockResolvedValue({ success: true, data: classificationStatus() })
    renderAt('/ugc/admin/settings')
    expect(await screen.findByRole('heading', { name: 'Automatic genre classification' })).toBeInTheDocument()
    expect(screen.getByText('Automatic classification').nextSibling).toHaveTextContent('Running')
    expect(screen.getByText('For information only')).toBeInTheDocument()
    expect(screen.getByText('This month').nextSibling).toHaveTextContent('$0.005560')
    expect(screen.getByText('Spoken text received').nextSibling).toHaveTextContent('2')
    expect(screen.getAllByText('Insufficient evidence')[0].nextSibling).toHaveTextContent('3')
    for (const [label, count] of [['Queued for classification', '1'], ['Media expired', '2'], ['Unsupported duration', '1']]) {
      expect(screen.getByText(label).nextSibling).toHaveTextContent(count)
    }
    expect(screen.getByText('AI comparison').nextSibling).toHaveTextContent('Only when an administrator requests it')
    expect(screen.getByText(/classified · model called · charge confirmed usage/)).toBeInTheDocument()
    // No policy, budget or capacity language remains, and no activation control exists.
    expect(screen.queryByText(/budget|ceiling|authorized today|revoke|policy/i)).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /activate|resume|pause|revoke/i })).not.toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: 'Automation settings' }).length).toBeGreaterThan(0)
  })

  it('hides amounts without financial access', async () => {
    getUgcProviderReadiness.mockResolvedValue(readiness)
    getUgcClassificationStatus.mockResolvedValue({ success: true, data: classificationStatus({ financialsIncluded: false, expenditure: undefined }) })
    renderAt('/ugc/admin/settings')
    expect(await screen.findByRole('heading', { name: 'Automatic genre classification' })).toBeInTheDocument()
    expect(screen.getAllByText('Requires financial access').length).toBe(5)
    expect(screen.queryByText(/\$\d/)).not.toBeInTheDocument()
  })

  it('reports an emergency pause from the environment', async () => {
    getUgcProviderReadiness.mockResolvedValue(readiness)
    getUgcClassificationStatus.mockResolvedValue({
      success: true,
      data: classificationStatus({ automatic: { authority: 'unrestricted', spendable: false, emergencyPaused: true, aiComparison: { runsAutomatically: false } } }),
    })
    renderAt('/ugc/admin/settings')
    expect(await screen.findByText('Paused by the environment')).toBeInTheDocument()
    expect(screen.getByText('Emergency pause on')).toBeInTheDocument()
  })

  it('shows a load failure without inventing status', async () => {
    getUgcProviderReadiness.mockResolvedValue(readiness)
    getUgcClassificationStatus.mockResolvedValue({ success: false, message: 'Classification status is unavailable.' })
    renderAt('/ugc/admin/settings')
    expect(await screen.findByText('Classification status is unavailable.')).toBeInTheDocument()
    expect(screen.queryByText('Spoken text received')).not.toBeInTheDocument()
  })
})
