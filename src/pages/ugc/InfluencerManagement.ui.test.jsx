import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { AuthContext } from '../../contexts/AuthContext'
import UgcWorkspaceLayout from './workspace/UgcWorkspaceLayout'
import InfluencerManagement from './InfluencerManagement'

const listUgcInfluencers = vi.fn()
const listUgcCreators = vi.fn(async () => ({ success: false }))
const listUgcAnalyticsCreators = vi.fn()
const requestUgcInfluencerCollection = vi.fn()
const requestUgcInfluencerVerification = vi.fn()
const postUgcOperation = vi.fn()
const registerUgcInfluencer = vi.fn()
const configureUgcInfluencerSchedule = vi.fn(async () => ({ success: true, data: { message: 'Automatic collection is on.' } }))
const getUgcInfluencerStatus = vi.fn()

vi.mock('../../utils/adminApi', () => ({
  getUgcStatus: vi.fn(async () => ({ success: true, data: { enabled: true, mode: 'metadata-only' } })),
  listUgcInfluencers: (...args) => listUgcInfluencers(...args),
  listUgcAnalyticsCreators: (...args) => listUgcAnalyticsCreators(...args),
  listUgcCreators: (...args) => listUgcCreators(...args),
  getUgcAnalyticsOverview: vi.fn(async () => ({ success: false })),
  getUgcOperationsOverview: vi.fn(async () => ({ success: true, data: { accounts: [] } })),
  getUgcOperationsHistory: vi.fn(async () => ({ success: true, data: { history: [] } })),
  getUgcAutomationOverview: vi.fn(async () => ({ success: false })),
  getUgcGenreWorkspace: vi.fn(async () => ({ success: false })),
  requestUgcInfluencerCollection: (...args) => requestUgcInfluencerCollection(...args),
  requestUgcInfluencerVerification: (...args) => requestUgcInfluencerVerification(...args),
  postUgcOperation: (...args) => postUgcOperation(...args),
  configureUgcInfluencerSchedule: (...args) => configureUgcInfluencerSchedule(...args),
  updateUgcInfluencer: vi.fn(),
  archiveUgcInfluencer: vi.fn(),
  archiveUgcCreator: vi.fn(),
  restoreUgcCreator: vi.fn(),
  archiveUgcCreatorAccount: vi.fn(),
  restoreUgcCreatorAccount: vi.fn(),
  createUgcCreator: vi.fn(),
  createUgcCreatorAccount: vi.fn(),
  updateUgcCreator: vi.fn(),
  setUgcInfluencerCollectionMode: vi.fn(),
  getUgcHistoricalCollection: vi.fn(),
  prepareUgcHistoricalCollection: vi.fn(),
  approveUgcHistoricalCollection: vi.fn(),
  cancelUgcHistoricalCollection: vi.fn(),
  registerUgcInfluencer: (...args) => registerUgcInfluencer(...args),
  getUgcInfluencerStatus: (...args) => getUgcInfluencerStatus(...args),
}))

const directory = {
  success: true,
  data: {
    total: 2,
    summary: { registered: 2, verified: 2, monitored: 1, pendingVerification: 0, pendingInitialCollection: 1 },
    platformRestriction: null,
    collectionAdmission: {
      eligible: true,
      reason: null,
      nextEligibleAt: null,
      message: 'Initial collection runs as soon as the influencer is verified.',
      financialDetails: 'informational',
    },
    influencers: [
      {
        id: 'first-account',
        creatorId: 'first-creator',
        displayName: 'Validation creator',
        username: '___venkat.__.32',
        platform: 'instagram',
        identityStatus: 'verified',
        followers: 642,
        followersAvailable: true,
        providerReportedPosts: 10,
        providerReportedPostsAvailable: true,
        collectedContent: 5,
        latestCollectionStatus: 'completed',
        automaticSynchronization: 'enabled',
        lastSuccessfulSynchronization: '2026-12-03T06:48:56.374Z',
        nextEligibleSynchronization: '2026-12-04T00:30:00.000Z',
        pilotProtected: false,
        priority: 'normal',
        tags: [],
      },
      {
        id: 'sushma-account',
        creatorId: 'sushma-creator',
        displayName: 'sushma kaka',
        username: 'sushma_journal',
        platform: 'instagram',
        identityStatus: 'verified',
        followers: 9087,
        followersAvailable: true,
        providerReportedPosts: 104,
        providerReportedPostsAvailable: true,
        collectedContent: 0,
        latestCollectionStatus: 'pending_initial_collection',
        automaticSynchronization: 'disabled',
        lastSuccessfulSynchronization: null,
        nextEligibleSynchronization: '2026-12-05T00:00:00.000Z',
        pilotProtected: false,
        priority: 'normal',
        tags: [],
      },
    ],
  },
}

function renderPage(path = '/ugc/admin/influencers') {
  return render(
    <AuthContext.Provider value={{ user: { username: 'admin', isSuperAdmin: false, sectionAccess: ['ugc'] }, isAuthenticated: true, logout: vi.fn() }}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/ugc/admin" element={<UgcWorkspaceLayout />}>
            <Route path="influencers" element={<InfluencerManagement />} />
            <Route path="creators/:creatorId" element={<h1>Creator analytics</h1>} />
            <Route path="comparisons" element={<h1>Comparison</h1>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>
  )
}

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('influencer management', () => {
  it('keeps a deleted creator out when a secondary response still includes its account', async () => {
    listUgcCreators.mockResolvedValueOnce({ success: true, data: { creators: [], total: 0 } })
    listUgcInfluencers.mockResolvedValue(directory)
    listUgcAnalyticsCreators.mockResolvedValue({ success: true, data: { creators: [] } })
    renderPage()
    expect(await screen.findByRole('heading', { name: 'No influencers registered' })).toBeInTheDocument()
    expect(screen.queryByText('@___venkat.__.32 · instagram')).not.toBeInTheDocument()
  })

  it('links the section and shows stored influencer states', async () => {
    listUgcInfluencers.mockResolvedValue(directory)
    listUgcAnalyticsCreators.mockResolvedValue({ success: true, data: { creators: [] } })
    renderPage()
    expect(await screen.findByRole('link', { name: 'Influencers' })).toHaveAttribute('href', '/ugc/admin/influencers')
    expect(screen.getByRole('heading', { name: 'Influencers' })).toBeInTheDocument()
    expect(await screen.findByText('@___venkat.__.32 · instagram')).toBeInTheDocument()
    expect(screen.getByText('@sushma_journal · instagram')).toBeInTheDocument()
    expect(screen.getByText((_, node) => node?.classList?.contains('ugc-aud-item') && node.textContent === '642 followers')).toBeInTheDocument()
    expect(screen.getByText((_, node) => node?.classList?.contains('ugc-aud-item') && node.textContent === '9,087 followers')).toBeInTheDocument()
    expect(screen.getByText('Collected')).toBeInTheDocument()
    expect(screen.getByText('Pending initial collection')).toBeInTheDocument()
    expect(screen.queryByText(/pilot|authoriz|provider day/i)).not.toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.queryByText('Collecting historical posts')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Account actions for sushma kaka' }))
    fireEvent.click(screen.getByRole('menuitem', { name: 'View analytics' }))
    expect(await screen.findByRole('heading', { name: 'Creator analytics' })).toBeInTheDocument()
  })

  it('shows historical collection progress on the influencer row', async () => {
    listUgcInfluencers.mockResolvedValue({
      ...directory,
      data: {
        ...directory.data,
        influencers: [{
          ...directory.data.influencers[1],
          displayName: 'GuideXpert',
          username: 'guidexpert.co.in',
          historicalCollection: {
            status: 'collecting',
            stored: 0,
            reported: 34,
            message: 'The provider batch is still running.',
          },
        }],
      },
    })
    listUgcAnalyticsCreators.mockResolvedValue({ success: true, data: { creators: [] } })
    renderPage()
    fireEvent.click(await screen.findByRole('button', { name: 'Historical collecting' }))
    expect(screen.getByText('Collecting historical posts')).toBeInTheDocument()
    expect(screen.getByText('0 stored of 34 reported. The provider batch is still running.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('link', { name: 'View collection progress' }))
    expect(await screen.findByRole('heading', { name: 'Creator analytics' })).toBeInTheDocument()
  })

  it('runs the initial collection for a verified influencer without an eligibility or budget gate', async () => {
    listUgcInfluencers.mockResolvedValue(directory)
    listUgcAnalyticsCreators.mockResolvedValue({ success: true, data: { creators: [] } })
    requestUgcInfluencerCollection.mockResolvedValue({ success: true, data: {}, message: 'Collection started.' })
    renderPage()
    await screen.findByText('@sushma_journal · instagram')
    fireEvent.click(screen.getByRole('button', { name: 'Account actions for Validation creator' }))
    fireEvent.click(screen.getByRole('menuitem', { name: 'Account operations' }))
    expect(screen.getByRole('menuitem', { name: 'Initial collection' })).toBeEnabled()
    fireEvent.click(screen.getByRole('button', { name: 'Account actions for sushma kaka' }))
    fireEvent.click(screen.getByRole('menuitem', { name: 'Account operations' }))
    fireEvent.click(screen.getByRole('menuitem', { name: 'Initial collection' }))
    expect(await screen.findByText('Collection started.')).toBeInTheDocument()
    expect(requestUgcInfluencerCollection).toHaveBeenCalledWith('sushma-account')
    expect(screen.queryByText(/Next eligible time|financial eligibility/)).not.toBeInTheDocument()
  })

  it('explains disabled operations and keeps blocked requests from running', async () => {
    listUgcInfluencers.mockResolvedValue({
      ...directory,
      data: {
        ...directory.data,
        collectionAdmission: { eligible: false, message: 'Collection capacity has been reached.' },
      },
    })
    listUgcAnalyticsCreators.mockResolvedValue({ success: true, data: { creators: [] } })
    renderPage()

    const trigger = await screen.findByRole('button', { name: 'Account actions for sushma kaka' })
    fireEvent.keyDown(trigger, { key: 'ArrowDown' })
    expect(screen.getByRole('menuitem', { name: 'Inspect details' })).toHaveFocus()
    expect(screen.queryByRole('menuitem', { name: 'Initial collection' })).not.toBeInTheDocument()

    const operations = screen.getByRole('menuitem', { name: 'Account operations' })
    fireEvent.click(operations)
    const back = screen.getByRole('menuitem', { name: 'Back to account actions' })
    expect(back).toHaveFocus()
    fireEvent.keyDown(back, { key: 'ArrowDown' })
    const verify = screen.getByRole('menuitem', { name: 'Verify account' })
    expect(verify).toHaveFocus()
    expect(verify).toHaveAccessibleDescription('This identity is already verified.')

    const collect = screen.getByRole('menuitem', { name: 'Initial collection' })
    expect(collect).toHaveAttribute('aria-disabled', 'true')
    expect(collect).toHaveAccessibleDescription('Collection capacity has been reached.')
    fireEvent.click(collect)
    expect(requestUgcInfluencerCollection).not.toHaveBeenCalled()

    fireEvent.keyDown(verify, { key: 'Escape' })
    expect(screen.getByRole('menuitem', { name: 'Account operations' })).toHaveFocus()
    fireEvent.keyDown(document.activeElement, { key: 'Escape' })
    expect(trigger).toHaveFocus()
  })

  it('turns automatic collection on from the schedule dialog with no authorization', async () => {
    listUgcInfluencers.mockResolvedValue(directory)
    listUgcAnalyticsCreators.mockResolvedValue({ success: true, data: { creators: [] } })
    renderPage()
    await screen.findByText('@sushma_journal · instagram')
    fireEvent.click(screen.getByRole('button', { name: 'Account actions for sushma kaka' }))
    fireEvent.click(screen.getByRole('menuitem', { name: 'Account operations' }))
    fireEvent.click(screen.getByRole('menuitem', { name: 'Configure schedule' }))
    const toggle = await screen.findByRole('checkbox', { name: 'Collect automatically' })
    expect(screen.queryByText(/authoriz/i)).not.toBeInTheDocument()
    if (!toggle.checked) fireEvent.click(toggle)
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('Automatic collection is on.')).toBeInTheDocument()
    expect(configureUgcInfluencerSchedule).toHaveBeenCalledWith('sushma-account', { cadence: 'twice_daily_ist', enabled: true, paused: false })
  })

  it('pauses and resumes automatic tracking for one influencer', async () => {
    listUgcInfluencers.mockResolvedValue(directory)
    listUgcAnalyticsCreators.mockResolvedValue({ success: true, data: { creators: [] } })
    renderPage()
    await screen.findByText('@___venkat.__.32 · instagram')
    fireEvent.click(screen.getByRole('button', { name: 'Account actions for Validation creator' }))
    fireEvent.click(screen.getByRole('menuitem', { name: 'Account operations' }))
    fireEvent.click(screen.getByRole('menuitem', { name: 'Pause automatic tracking' }))
    await screen.findByText('Automatic collection is on.')
    expect(configureUgcInfluencerSchedule).toHaveBeenCalledWith('first-account', { cadence: 'twice_daily_ist', enabled: true, paused: true })
  })

  it('rejects a duplicate registration and a missing verification grant', async () => {
    listUgcInfluencers.mockResolvedValue(directory)
    listUgcAnalyticsCreators.mockResolvedValue({ success: true, data: { creators: [] } })
    getUgcInfluencerStatus.mockResolvedValue({ success: true, data: { account: { onboardingStage: 'pending_verification' }, identity: { verified: false }, operation: { status: 'not_started' }, blockers: [] } })
    registerUgcInfluencer.mockResolvedValue({ success: false, status: 409, message: 'This Instagram account is already registered.' })
    renderPage()
    expect(await screen.findByRole('button', { name: 'Add influencer' })).toBeInTheDocument()
    expect(screen.queryByLabelText(/Instagram username/)).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Add influencer' }))
    expect(screen.getByRole('dialog', { name: /Add influencer/ })).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText(/Instagram username/), { target: { value: 'sushma_journal' } })
    fireEvent.click(screen.getByRole('button', { name: 'Review account' }))
    fireEvent.click(screen.getByRole('button', { name: 'Register influencer' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/already registered/)
    registerUgcInfluencer.mockResolvedValue({ success: true, data: { account: { id: 'new-account', creatorId: 'new-creator' } } })
    fireEvent.click(screen.getByRole('button', { name: 'Register influencer' }))
    expect(await screen.findByText(/Waiting for verification/)).toBeInTheDocument()
    requestUgcInfluencerVerification.mockResolvedValue({ success: false, status: 403, message: 'Verification requires the verify_accounts grant.' })
    fireEvent.click(screen.getByRole('button', { name: 'Request verification' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/verify_accounts/)
  })
})
