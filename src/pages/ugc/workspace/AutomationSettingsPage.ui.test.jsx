import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'

vi.mock('../../../utils/adminApi', () => ({
  getUgcAutomationOverview: vi.fn(),
  getUgcFinancialSummary: vi.fn(),
  postUgcAutomationAction: vi.fn(),
  putUgcAutomationAccount: vi.fn(),
  putUgcAutomationSettings: vi.fn(),
}))

import { getUgcAutomationOverview, getUgcFinancialSummary, postUgcAutomationAction, putUgcAutomationAccount, putUgcAutomationSettings } from '../../../utils/adminApi'
import AutomationSettingsPage from './AutomationSettingsPage'

function overview(overrides = {}) {
  return {
    success: true,
    data: {
      settings: {
        automaticSyncEnabled: true,
        automaticClassificationEnabled: true,
        paused: { active: false },
        emergencyStop: { active: false },
      },
      effective: { sync: { ok: true }, classification: { ok: true } },
      environment: { emergencyPause: false, schedulerEnabled: true, dispatcherEnabled: true },
      sync: {
        schedule: {
          windows: [{ name: 'morning', hour: 6, minute: 0 }, { name: 'afternoon', hour: 16, minute: 0 }],
          windowOpen: null,
          nextWindowAt: '2026-12-06T00:30:00.000Z',
          nextWindowName: 'morning',
        },
        lastRunAt: '2026-12-05T10:30:00.000Z',
        lastSuccessAt: '2026-12-05T10:31:00.000Z',
        lastOccurrence: { status: 'completed', window: 'afternoon', errorCode: null },
        failureReasons7d: { provider_timeout: 2 },
      },
      accounts: {
        total: 3,
        verified: 2,
        syncing: 1,
        paused: 1,
        rows: [
          { accountId: 'a1', creatorName: 'Asha', handle: 'asha', verified: true, automaticSync: { enabled: true, paused: false, lastSucceededAt: '2026-12-05T10:31:00.000Z', nextEligibleAt: '2026-12-06T00:30:00.000Z', consecutiveFailures: 0 } },
          { accountId: 'a2', creatorName: 'Ravi', handle: 'ravi', verified: true, automaticSync: { enabled: true, paused: true, pauseReason: 'operator_paused', consecutiveFailures: 1 } },
          { accountId: 'a3', creatorName: 'Meera', handle: 'meera', verified: false, automaticSync: { enabled: false, paused: false, consecutiveFailures: 0 } },
        ],
      },
      classification: {
        queue: { queued: 4, bySource: { new_post: 1, historical: 3 }, nextRetryAt: null, waitingForProviderRateLimit: 1, failureReasons7d: {}, dispatchers: [] },
        pipeline: { successful: 12, failed: 1 },
      },
      historical: {
        active: [{ id: 'h1', accountId: 'a1', status: 'running', classifyAfterCollection: true, retrieved: 40, newlyStored: 35, batchesCompleted: 2, batchesFailed: 0, nextRunAt: null }],
        recent: [],
      },
      providers: { apify: { configured: true }, openai: { configured: true }, media: { ffmpegAvailable: true, ffprobeAvailable: true } },
      audit: [{ action: 'paused', at: '2026-12-04T10:00:00.000Z', note: 'maintenance' }],
      ...overrides,
    },
  }
}

const financial = {
  success: true,
  data: {
    apify: { month: { totalUsd: 0.5, requests: 12 }, today: { totalUsd: 0.05, requests: 2 }, credit: { status: 'available', remainingUsd: 4.2 } },
    openai: { month: { totalUsd: 0.0055 }, today: { totalUsd: 0.001 }, costPerContentUsd: 0.0011 },
    estimatedVersusActual: { apifyConfirmedUsd: 0.4, apifyEstimatedUsd: 0.1, openaiConfirmedUsd: 0.004, openaiEstimatedUsd: 0.0015 },
    unresolvedExposure: { totalUsd: 0, note: 'Unresolved amounts never block work.' },
  },
}

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('Automation settings page', () => {
  it('shows status, schedule, queue, influencers, historical progress and providers', async () => {
    getUgcAutomationOverview.mockResolvedValue(overview())
    getUgcFinancialSummary.mockResolvedValue(financial)
    render(<AutomationSettingsPage />)
    expect(await screen.findByRole('heading', { name: /Automation settings/ })).toBeInTheDocument()
    expect(screen.getByText('Automatic sync').nextSibling).toHaveTextContent('Running')
    expect(screen.getByText('Schedule').nextSibling).toHaveTextContent('06:00 and 16:00 IST')
    expect(screen.getAllByText('Failures, last 7 days', { selector: 'dt' })[0].nextSibling).toHaveTextContent('provider timeout: 2')
    expect(screen.getByText('Queued', { selector: 'dt' }).nextSibling).toHaveTextContent('4')
    expect(screen.getByText('Waiting for the provider rate limit').nextSibling).toHaveTextContent('1')
    const table = screen.getAllByRole('table')[0]
    expect(within(table).getByText('Paused')).toBeInTheDocument()
    expect(within(table).getByText('Not verified')).toBeInTheDocument()
    expect(screen.getByText(/35 new/)).toBeInTheDocument()
    expect(screen.getByText('Apify (Instagram collection)').nextSibling).toHaveTextContent('Configured')
    // Nothing on the page offers a ceiling, quota, or authorization.
    expect(screen.queryByText(/ceiling|quota|authorization|expires|pilot/i)).not.toBeInTheDocument()
  })

  it('shows informational spend when the administrator has financial access', async () => {
    getUgcAutomationOverview.mockResolvedValue(overview())
    getUgcFinancialSummary.mockResolvedValue(financial)
    render(<AutomationSettingsPage />)
    expect(await screen.findByText('Financial monitoring')).toBeInTheDocument()
    expect(screen.getByText('Apify this month').nextSibling).toHaveTextContent('$0.5000 · 12 requests')
    expect(screen.getByText('Apify balance').nextSibling).toHaveTextContent('$4.2000 remaining')
    expect(screen.getByText('For information only. Never blocks work')).toBeInTheDocument()
  })

  it('withholds amounts without the financial grant', async () => {
    getUgcAutomationOverview.mockResolvedValue(overview())
    getUgcFinancialSummary.mockResolvedValue({ success: false, status: 403, message: 'forbidden' })
    render(<AutomationSettingsPage />)
    expect(await screen.findByText('Amounts need the financial access permission.')).toBeInTheDocument()
    expect(screen.queryByText(/\$\d/)).not.toBeInTheDocument()
  })

  it('explains why automation is stopped', async () => {
    getUgcAutomationOverview.mockResolvedValue(overview({
      settings: { automaticSyncEnabled: true, automaticClassificationEnabled: false, paused: { active: true }, emergencyStop: { active: false } },
      effective: { sync: { ok: false, code: 'automation_paused' }, classification: { ok: false, code: 'automation_paused' } },
    }))
    getUgcFinancialSummary.mockResolvedValue(financial)
    render(<AutomationSettingsPage />)
    expect(await screen.findAllByText('Automation is paused')).toHaveLength(2)
    expect(screen.getByRole('button', { name: 'Resume automation' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Turn automatic classification on' })).toBeInTheDocument()
  })

  it('saves a switch and a pause with the reason', async () => {
    getUgcAutomationOverview.mockResolvedValue(overview())
    getUgcFinancialSummary.mockResolvedValue(financial)
    putUgcAutomationSettings.mockResolvedValue({ success: true, data: {} })
    postUgcAutomationAction.mockResolvedValue({ success: true, data: {} })
    render(<AutomationSettingsPage />)
    fireEvent.change(await screen.findByLabelText(/Reason/), { target: { value: 'provider outage' } })
    fireEvent.click(screen.getByRole('button', { name: 'Turn automatic sync off' }))
    await waitFor(() => expect(putUgcAutomationSettings).toHaveBeenCalledWith({ automaticSyncEnabled: false, reason: 'provider outage' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Pause automation' }))
    await waitFor(() => expect(postUgcAutomationAction).toHaveBeenCalledWith('pause', { reason: 'provider outage' }))
    await waitFor(() => expect(getUgcAutomationOverview.mock.calls.length).toBeGreaterThan(2))
  })

  it('needs a second click for the emergency stop and can be cancelled', async () => {
    getUgcAutomationOverview.mockResolvedValue(overview())
    getUgcFinancialSummary.mockResolvedValue(financial)
    postUgcAutomationAction.mockResolvedValue({ success: true, data: {} })
    render(<AutomationSettingsPage />)
    fireEvent.click(await screen.findByRole('button', { name: 'Emergency stop' }))
    expect(postUgcAutomationAction).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(postUgcAutomationAction).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Emergency stop' }))
    fireEvent.click(screen.getByRole('button', { name: 'Confirm emergency stop' }))
    await waitFor(() => expect(postUgcAutomationAction).toHaveBeenCalledWith('emergency-stop', { reason: '' }))
  })

  it('pauses, resumes and turns on one influencer', async () => {
    getUgcAutomationOverview.mockResolvedValue(overview())
    getUgcFinancialSummary.mockResolvedValue(financial)
    putUgcAutomationAccount.mockResolvedValue({ success: true, data: {} })
    render(<AutomationSettingsPage />)
    fireEvent.click(await screen.findByRole('button', { name: 'Pause asha' }))
    await waitFor(() => expect(putUgcAutomationAccount).toHaveBeenCalledWith('a1', { paused: true }))
    fireEvent.click(await screen.findByRole('button', { name: 'Resume ravi' }))
    await waitFor(() => expect(putUgcAutomationAccount).toHaveBeenCalledWith('a2', { paused: false }))
    // An unverified influencer has no switch.
    expect(screen.queryByRole('button', { name: /meera/ })).not.toBeInTheDocument()
  })

  it('shows the server message when a change is refused', async () => {
    getUgcAutomationOverview.mockResolvedValue(overview())
    getUgcFinancialSummary.mockResolvedValue(financial)
    postUgcAutomationAction.mockResolvedValue({ success: false, status: 403, message: 'Changing automation settings needs the manage_schedules grant.' })
    render(<AutomationSettingsPage />)
    fireEvent.click(await screen.findByRole('button', { name: 'Pause automation' }))
    expect(await screen.findByText('Changing automation settings needs the manage_schedules grant.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Pause automation' })).toBeInTheDocument()
  })

  it('shows a load failure without inventing status', async () => {
    getUgcAutomationOverview.mockResolvedValue({ success: false, message: 'Automation status is unavailable.' })
    getUgcFinancialSummary.mockResolvedValue(financial)
    render(<AutomationSettingsPage />)
    expect(await screen.findByText('Automation status is unavailable.')).toBeInTheDocument()
    expect(screen.queryByText('Running')).not.toBeInTheDocument()
  })
})
