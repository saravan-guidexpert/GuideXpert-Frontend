import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'

vi.mock('../../../utils/adminApi', () => ({
  getUgcOperationsOverview: vi.fn(),
  getUgcOperationsHistory: vi.fn(),
  getUgcProviderReadiness: vi.fn(),
  postUgcOperation: vi.fn(),
  postUgcSchedule: vi.fn(),
  getUgcOperationProgress: vi.fn(),
  getUgcAnalyticsAccount: vi.fn(),
  getUgcClassificationStatus: vi.fn(),
  postUgcClassificationPolicy: vi.fn(),
}))

import { getUgcClassificationStatus, getUgcOperationsHistory, getUgcOperationsOverview, getUgcProviderReadiness, postUgcClassificationPolicy, postUgcOperation } from '../../../utils/adminApi'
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
    automatic: { authority: 'recurring', spendable: true, emergencyPaused: false, aiComparison: { runsAutomatically: false, authorizedByClassificationPolicy: false } },
    policy: {
      code: 'ugc-recurring-classification-1',
      status: 'active',
      paused: false,
      expiresAt: '2027-01-04T00:00:00.000Z',
      retries: 0,
      providerFallback: false,
      reclassifyExisting: false,
      historicalBackfill: false,
      classificationModel: 'gpt-6-luna',
      transcriptionModel: 'gpt-transcribe',
    },
    capacity: { authorizedItemsRemaining: 7, classificationRequestsRemainingToday: 7, transcriptionRequestsRemainingToday: 8, concurrentSlots: 1, inFlight: 0 },
    pipeline: { pendingMediaHandoffs: 2, pendingClassifications: 1, successful: 5, failed: 1, insufficientEvidence: 3, budgetBlocked: 1, ambiguousSubmissions: 0 },
    delayed: {
      statuses: [
        { code: 'waiting_for_budget', label: 'Waiting for budget', count: 1 },
        { code: 'waiting_for_concurrency', label: 'Waiting for concurrency', count: 0 },
        { code: 'media_expired', label: 'Media expired', count: 2 },
        { code: 'unsupported_duration', label: 'Unsupported duration', count: 1 },
        { code: 'insufficient_evidence', label: 'Insufficient evidence', count: 3 },
        { code: 'awaiting_authorized_media_retrieval', label: 'Awaiting authorized media retrieval', count: 4 },
      ],
      mediaRecovery: 'Expired media is never recovered automatically. A new retrieval needs its own explicit authorization.',
      startsRetrieval: false,
    },
    audioEvidence: { withSpokenText: 2, receivedEmpty: 1, noSpeechRequired: 1, noAudio: 0, failedOrMissing: 0, unrecorded: 1 },
    recentAttempts: [{ platform: 'instagram', status: 'classified', modelCalled: true, chargeState: 'confirmed_usage', ambiguous: false, updatedAt: '2026-12-04T05:00:00.000Z' }],
    expenditure: {
      month: { committedUsd: 0.00555992, confirmedUsd: 0.00105992, estimatedUsd: 0.0045, unresolvedUsd: 0 },
      day: { committedUsd: 0.00555992, unsettledCharges: 0 },
      limits: { monthlyCeilingUsd: 1.54, dailyCeilingUsd: 0.0528 },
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
        instagram: { configured: true, unknownChargeBlocked: true },
        youtube: { configured: false },
        gemini: { previousHttpStatus: 503 },
        collectionOptions: [{ items: 5, available: true }, { items: 10, available: false, reason: 'The current cap is 5.' }],
      },
    })
    getUgcClassificationStatus.mockResolvedValue({ success: true, data: { ...classificationStatus(), financialsIncluded: false, expenditure: undefined } })
    renderAt('/ugc/admin/settings')
    expect(await screen.findByRole('heading', { name: /Provider control center/i })).toBeInTheDocument()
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
          authorization: { active: false, code: 'authorization_missing', reason: 'An active execution authorization is required.' },
          actions: { full_synchronization: { available: false, reason: 'An active execution authorization is required.' } },
        }],
      },
    })
    getUgcOperationsHistory.mockResolvedValue({
      success: true,
      data: {
        history: [
          { id: 'sync-cancelled', accountId: 'acct-1', status: 'cancelled', scope: 'full', platform: 'instagram', completedAt: '2026-12-03T06:39:16.825Z', error: { code: 'authorization_missing_historical_exposure' } },
          { id: 'sync-done', accountId: 'acct-1', status: 'completed', scope: 'full', platform: 'instagram', completedAt: '2026-12-02T18:42:16.761Z', error: { code: null } },
        ],
      },
    })
    getUgcProviderReadiness.mockResolvedValue({ success: true, data: {} })
    renderAt('/ugc/admin/sync')
    expect((await screen.findAllByText('3 Dec 2026, 12:12 am')).length).toBeGreaterThan(0)
    expect(screen.queryByText('No completed synchronization')).not.toBeInTheDocument()
    expect(screen.getByText(/Latest attempt Cancelled/)).toBeInTheDocument()
    expect(screen.getAllByText('An active execution authorization is required.').length).toBeGreaterThan(0)
    expect(screen.getAllByText('authorization_missing_historical_exposure').length).toBeGreaterThan(0)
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

  it('shows automatic synchronization inactive until a recurring authorization exists', async () => {
    getUgcOperationsOverview.mockResolvedValue({
      success: true,
      data: {
        totals: { trackedAccounts: 1, awaitingVerification: 0, analyticsAvailable: 1, synchronizationRows: 1 },
        localExecution: { available: true },
        accounts: [{
          accountId: 'fixture-account',
          creatorName: 'Fixture creator',
          platform: 'instagram',
          handle: 'fixture.sample',
          verified: true,
          synchronization: null,
          schedule: {
            automatic: 'disabled',
            profileIntervalMs: 86400000,
            contentIntervalMs: 86400000,
            maxContentItems: 5,
            nextEligibleAt: null,
            remainingOccurrences: 0,
            authorizationStatus: 'missing',
            manageable: false,
          },
        }],
      },
    })
    getUgcOperationsHistory.mockResolvedValue({ success: true, data: { history: [] } })
    getUgcProviderReadiness.mockResolvedValue({ success: true, data: {} })
    renderAt('/ugc/admin/sync')
    expect(await screen.findByText('Inactive')).toBeInTheDocument()
    expect(screen.getByText('Fixture schedule observation. This is not live production execution.')).toBeInTheDocument()
    expect(screen.getByText('A saved policy does not authorize expenditure.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Pause automatic synchronization' })).toBeDisabled()
  })

  it('shows a paused fixture schedule separately from live execution', async () => {
    getUgcOperationsOverview.mockResolvedValue({
      success: true,
      data: {
        totals: { trackedAccounts: 1, awaitingVerification: 0, analyticsAvailable: 1, synchronizationRows: 1 },
        localExecution: { available: false },
        accounts: [{
          accountId: 'fixture-account',
          creatorName: 'Fixture creator',
          platform: 'instagram',
          handle: 'fixture.sample',
          verified: true,
          synchronization: { id: 'fixture-sync', status: 'pending', scope: 'full', intent: 'scheduled' },
          schedule: {
            automatic: 'paused',
            profileIntervalMs: 86400000,
            contentIntervalMs: 86400000,
            maxContentItems: 5,
            nextEligibleAt: '2026-12-05T02:15:00.000Z',
            lastAttemptedAt: '2026-12-04T02:15:00.000Z',
            lastSucceededAt: '2026-12-03T02:15:00.000Z',
            remainingOccurrences: 2,
            authorizationStatus: 'active',
            authorizationExpiresAt: '2026-12-10T02:15:00.000Z',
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
    renderAt('/ugc/admin/sync')
    expect(await screen.findByText('Paused')).toBeInTheDocument()
    expect(screen.getAllByText('24 hours').length).toBeGreaterThan(0)
    expect(screen.getByText('Fixture schedule observation. This is not live production execution.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Resume automatic synchronization' })).toBeEnabled()
    expect(screen.getAllByText('Pending').length).toBeGreaterThan(0)
  })
})

describe('automatic genre classification panel', () => {
  const readiness = { success: true, data: { liveExecution: { available: false }, gates: {}, instagram: {}, youtube: {}, gemini: {}, collectionOptions: [] } }

  it('shows the policy, budget, capacity, pipeline, audio coverage and attempts', async () => {
    getUgcProviderReadiness.mockResolvedValue(readiness)
    getUgcClassificationStatus.mockResolvedValue({ success: true, data: classificationStatus() })
    renderAt('/ugc/admin/settings')
    expect(await screen.findByRole('heading', { name: 'Automatic genre classification' })).toBeInTheDocument()
    expect(screen.getByText('Active')).toBeInTheDocument()
    expect(screen.getByText('$0.005560 of $1.5400 committed')).toBeInTheDocument()
    expect(screen.getByText('Items still authorized today').nextSibling).toHaveTextContent('7')
    expect(screen.getByText('Spoken text received').nextSibling).toHaveTextContent('2')
    expect(screen.getByText('Blocked by budget').nextSibling).toHaveTextContent('1')
    expect(screen.getAllByText('Insufficient evidence')[0].nextSibling).toHaveTextContent('3')
    // Every delayed item keeps an explicit reason.
    for (const [label, count] of [['Waiting for budget', '1'], ['Waiting for concurrency', '0'], ['Media expired', '2'], ['Unsupported duration', '1'], ['Awaiting authorized media retrieval', '4']]) {
      expect(screen.getByText(label).nextSibling).toHaveTextContent(count)
    }
    expect(screen.getAllByText('Insufficient evidence')[1].nextSibling).toHaveTextContent('3')
    expect(screen.getByText('Automatic retries').nextSibling).toHaveTextContent('None')
    expect(screen.getByText('AI comparison').nextSibling).toHaveTextContent('Only when an administrator requests it')
    expect(screen.getByText(/classified · model called · charge confirmed usage/)).toBeInTheDocument()
    // Activation and resume are never offered from the browser.
    expect(screen.queryByRole('button', { name: /activate|resume/i })).not.toBeInTheDocument()
  })

  it('hides amounts without financial access', async () => {
    getUgcProviderReadiness.mockResolvedValue(readiness)
    getUgcClassificationStatus.mockResolvedValue({ success: true, data: classificationStatus({ financialsIncluded: false, expenditure: undefined }) })
    renderAt('/ugc/admin/settings')
    expect(await screen.findByRole('heading', { name: 'Automatic genre classification' })).toBeInTheDocument()
    expect(screen.getAllByText('Requires financial access').length).toBe(2)
    expect(screen.queryByText(/\$\d/)).not.toBeInTheDocument()
  })

  it('shows a prepared but inactive state with no controls', async () => {
    getUgcProviderReadiness.mockResolvedValue(readiness)
    getUgcClassificationStatus.mockResolvedValue({
      success: true,
      data: classificationStatus({
        automatic: { authority: 'none', spendable: false, emergencyPaused: false, aiComparison: { runsAutomatically: false, authorizedByClassificationPolicy: false } },
        policy: { code: 'ugc-recurring-classification-1', status: 'prepared_inactive', retries: 0, providerFallback: false, reclassifyExisting: false, historicalBackfill: false },
        capacity: null,
      }),
    })
    renderAt('/ugc/admin/settings')
    expect(await screen.findByText('Prepared, not activated')).toBeInTheDocument()
    expect(screen.getByText('Automatic spending').nextSibling).toHaveTextContent('Off')
    expect(screen.queryByRole('button', { name: /pause|revoke/i })).not.toBeInTheDocument()
  })

  it('requires a second confirmation before pausing and reports the result', async () => {
    getUgcProviderReadiness.mockResolvedValue(readiness)
    getUgcClassificationStatus
      .mockResolvedValueOnce({ success: true, data: classificationStatus() })
      .mockResolvedValue({
        success: true,
        data: classificationStatus({
          automatic: { authority: 'none', spendable: false, emergencyPaused: true, aiComparison: { runsAutomatically: false, authorizedByClassificationPolicy: false } },
          policy: { code: 'ugc-recurring-classification-1', status: 'paused', paused: true, retries: 0, providerFallback: false, reclassifyExisting: false, historicalBackfill: false },
        }),
      })
    postUgcClassificationPolicy.mockResolvedValue({ success: true, data: { success: true, status: 'paused' } })
    renderAt('/ugc/admin/settings')
    fireEvent.click(await screen.findByRole('button', { name: 'Pause classification' }))
    expect(postUgcClassificationPolicy).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Confirm pause' }))
    await waitFor(() => expect(postUgcClassificationPolicy).toHaveBeenCalledWith('pause', expect.any(Object)))
    expect(await screen.findByText('Automatic classification is paused. No new paid work will start.')).toBeInTheDocument()
    expect((await screen.findAllByText('Paused', { selector: 'dd' })).length).toBe(2)
    expect(screen.queryByRole('button', { name: 'Pause classification' })).not.toBeInTheDocument()
  })

  it('can cancel a pending revoke, and explains a refusal without changing state', async () => {
    getUgcProviderReadiness.mockResolvedValue(readiness)
    getUgcClassificationStatus.mockResolvedValue({ success: true, data: classificationStatus() })
    postUgcClassificationPolicy.mockResolvedValue({ success: false, status: 403, message: 'forbidden' })
    renderAt('/ugc/admin/settings')
    fireEvent.click(await screen.findByRole('button', { name: 'Revoke authorization' }))
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(postUgcClassificationPolicy).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Revoke authorization' }))
    fireEvent.click(screen.getByRole('button', { name: 'Confirm revoke' }))
    expect(await screen.findByText('Your account is not permitted to change the classification policy.')).toBeInTheDocument()
    expect(screen.getByText('Active')).toBeInTheDocument()
  })

  it('shows a load failure without inventing status', async () => {
    getUgcProviderReadiness.mockResolvedValue(readiness)
    getUgcClassificationStatus.mockResolvedValue({ success: false, message: 'Classification status is unavailable.' })
    renderAt('/ugc/admin/settings')
    expect(await screen.findByText('Classification status is unavailable.')).toBeInTheDocument()
    expect(screen.queryByText('Spoken text received')).not.toBeInTheDocument()
  })
})
