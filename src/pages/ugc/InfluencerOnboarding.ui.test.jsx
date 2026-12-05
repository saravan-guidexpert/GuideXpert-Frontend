import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import InfluencerOnboarding from './InfluencerOnboarding'

const registerUgcInfluencer = vi.fn()
const getUgcInfluencerStatus = vi.fn()
const requestUgcInfluencerVerification = vi.fn()
const requestUgcInfluencerCollection = vi.fn()
const configureUgcInfluencerSchedule = vi.fn(async () => ({ success: true, data: {} }))
const setUgcInfluencerCollectionMode = vi.fn()
const getUgcHistoricalCollection = vi.fn()
const prepareUgcHistoricalCollection = vi.fn()
const approveUgcHistoricalCollection = vi.fn()
const cancelUgcHistoricalCollection = vi.fn()

vi.mock('../../utils/adminApi', () => ({
  registerUgcInfluencer: (...args) => registerUgcInfluencer(...args),
  getUgcInfluencerStatus: (...args) => getUgcInfluencerStatus(...args),
  requestUgcInfluencerVerification: (...args) => requestUgcInfluencerVerification(...args),
  requestUgcInfluencerCollection: (...args) => requestUgcInfluencerCollection(...args),
  configureUgcInfluencerSchedule: (...args) => configureUgcInfluencerSchedule(...args),
  setUgcInfluencerCollectionMode: (...args) => setUgcInfluencerCollectionMode(...args),
  getUgcHistoricalCollection: (...args) => getUgcHistoricalCollection(...args),
  prepareUgcHistoricalCollection: (...args) => prepareUgcHistoricalCollection(...args),
  approveUgcHistoricalCollection: (...args) => approveUgcHistoricalCollection(...args),
  cancelUgcHistoricalCollection: (...args) => cancelUgcHistoricalCollection(...args),
}))

const pendingStatus = {
  success: true,
  data: {
    account: { onboardingStage: 'pending_verification', creatorId: 'c1' },
    verificationAuthorization: { status: 'not_required', persisted: false },
    collectionAuthorization: { status: 'not_required', persisted: false },
    operation: { status: 'not_started' },
    identity: { verified: false, platformAccountId: null, username: null },
    baselineAvailable: false,
    recurringAuthorization: { status: 'not_required' },
    blockers: ['Identity is not verified.'],
  },
}

function renderWizard() {
  return render(
    <MemoryRouter>
      <InfluencerOnboarding onClose={() => {}} />
    </MemoryRouter>,
  )
}

describe('influencer onboarding wizard', () => {
  afterEach(() => {
    cleanup()
    registerUgcInfluencer.mockReset()
    getUgcInfluencerStatus.mockReset()
    requestUgcInfluencerVerification.mockReset()
    requestUgcInfluencerCollection.mockReset()
    configureUgcInfluencerSchedule.mockReset()
    setUgcInfluencerCollectionMode.mockReset()
    getUgcHistoricalCollection.mockReset()
    prepareUgcHistoricalCollection.mockReset()
    approveUgcHistoricalCollection.mockReset()
    cancelUgcHistoricalCollection.mockReset()
    configureUgcInfluencerSchedule.mockResolvedValue({ success: true, data: {} })
    sessionStorage.clear()
    getUgcInfluencerStatus.mockResolvedValue(pendingStatus)
  })

  it('starts a new influencer at account details when a previous registration is still stored', () => {
    sessionStorage.setItem('ugc-onboarding-account', 'previous-account')
    renderWizard()
    expect(screen.getByRole('heading', { name: 'Account information' })).toBeInTheDocument()
    expect(screen.queryByText('Verification complete')).not.toBeInTheDocument()
    expect(getUgcInfluencerStatus).not.toHaveBeenCalled()
    expect(sessionStorage.getItem('ugc-onboarding-account')).toBeNull()
  })

  it('rejects an arbitrary URL before registration', () => {
    renderWizard()
    fireEvent.change(screen.getByLabelText(/Instagram username/), { target: { value: 'https://example.com/creator' } })
    fireEvent.click(screen.getByRole('button', { name: 'Review account' }))
    expect(screen.getByRole('alert')).toHaveTextContent(/Instagram username or HTTPS profile URL/)
    expect(registerUgcInfluencer).not.toHaveBeenCalled()
  })

  it('reviews a normalized username and does not present verification as complete', async () => {
    registerUgcInfluencer.mockResolvedValue({
      success: true,
      data: { account: { id: 'a1', creatorId: 'c1', onboardingStage: 'pending_verification' } },
    })
    renderWizard()
    fireEvent.change(screen.getByLabelText(/Instagram username/), { target: { value: '@New.Creator' } })
    fireEvent.click(screen.getByRole('button', { name: 'Review account' }))
    expect(screen.getByText('@new.creator')).toBeInTheDocument()
    expect(screen.getByText(/not a verified identity/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Register influencer' }))
    expect(await screen.findByText(/Verification has not started/)).toBeInTheDocument()
    expect(screen.getByText('Not verified.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled()
    expect(registerUgcInfluencer).toHaveBeenCalledWith(expect.objectContaining({ identity: '@New.Creator' }))
    requestUgcInfluencerVerification.mockResolvedValue({ success: false, status: 403, message: 'Verification requires the verify_accounts grant.' })
    fireEvent.click(screen.getByRole('button', { name: 'Request verification' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/verify_accounts/)
    expect(screen.getByText('Not verified.')).toBeInTheDocument()
  })

  it('keeps a failed registration pending', async () => {
    registerUgcInfluencer.mockResolvedValue({ success: false, status: 409, message: 'This Instagram account is already registered.' })
    renderWizard()
    fireEvent.change(screen.getByLabelText(/Instagram username/), { target: { value: 'new.creator' } })
    fireEvent.click(screen.getByRole('button', { name: 'Review account' }))
    fireEvent.click(screen.getByRole('button', { name: 'Register influencer' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/already registered/)
    expect(screen.queryByText(/Verification has not started/)).not.toBeInTheDocument()
  })

  it('opens each later step only after the previous one is stored', async () => {
    registerUgcInfluencer.mockResolvedValue({
      success: true,
      data: { account: { id: 'a1', creatorId: 'c1', onboardingStage: 'pending_verification' } },
    })
    requestUgcInfluencerVerification.mockResolvedValue({ success: true, data: {} })
    renderWizard()
    fireEvent.change(screen.getByLabelText(/Instagram username/), { target: { value: '@New.Creator' } })
    fireEvent.click(screen.getByRole('button', { name: 'Review account' }))
    fireEvent.click(screen.getByRole('button', { name: 'Register influencer' }))
    expect(await screen.findByText(/Verification has not started/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled()

    getUgcInfluencerStatus.mockResolvedValue({
      success: true,
      data: {
        ...pendingStatus.data,
        account: { onboardingStage: 'verified', creatorId: 'c1' },
        identity: { verified: true, platformAccountId: '80382460953', username: 'new.creator' },
        baselineAvailable: true,
      },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Request verification' }))
    expect(await screen.findByText('Verification complete')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Continue' })).toBeEnabled()
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
    expect(screen.getByRole('heading', { name: 'Initial collection' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled()

    getUgcInfluencerStatus.mockResolvedValue({
      success: true,
      data: {
        ...pendingStatus.data,
        account: { onboardingStage: 'active', creatorId: 'c1' },
        identity: { verified: true, platformAccountId: '80382460953', username: 'new.creator' },
        baselineAvailable: true,
      },
    })
    requestUgcInfluencerCollection.mockResolvedValue({ success: true, data: {} })
    fireEvent.click(screen.getByRole('button', { name: 'Request initial collection' }))
    expect(await screen.findByText('Collection completed')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Continue' })).toBeEnabled()
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))

    configureUgcInfluencerSchedule.mockResolvedValue({
      success: false,
      status: 409,
      message: 'The schedule was not saved.',
    })
    fireEvent.click(screen.getByRole('button', { name: 'Finish' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/not saved/)
    expect(screen.queryByText(/Automatic synchronization was saved/)).not.toBeInTheDocument()
    expect(configureUgcInfluencerSchedule).toHaveBeenCalledWith('a1', { cadence: 'twice_daily_ist', enabled: true })
  })

  async function reachCollectionStep() {
    registerUgcInfluencer.mockResolvedValue({
      success: true,
      data: { account: { id: 'a1', creatorId: 'c1', onboardingStage: 'pending_verification' } },
    })
    requestUgcInfluencerVerification.mockResolvedValue({ success: true, data: {} })
    renderWizard()
    fireEvent.change(screen.getByLabelText(/Instagram username/), { target: { value: '@New.Creator' } })
    fireEvent.click(screen.getByRole('button', { name: 'Review account' }))
    fireEvent.click(screen.getByRole('button', { name: 'Register influencer' }))
    await screen.findByText(/Verification has not started/)
    getUgcInfluencerStatus.mockResolvedValue({
      success: true,
      data: {
        ...pendingStatus.data,
        account: { onboardingStage: 'verified', creatorId: 'c1' },
        identity: { verified: true, platformAccountId: '80382460953', username: 'new.creator' },
        initialCollectionMode: 'latest_five',
      },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Request verification' }))
    await screen.findByText('Verification complete')
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
    await screen.findByRole('heading', { name: 'Initial collection' })
  }

  it('defaults to the latest five posts and choosing another option sends nothing to the provider', async () => {
    getUgcHistoricalCollection.mockResolvedValue({ success: true, data: { activated: true, verified: true, collection: null } })
    await reachCollectionStep()
    expect(screen.getByRole('radio', { name: /Fetch latest 5 posts/ })).toBeChecked()
    expect(screen.getByRole('radio', { name: /Fetch all historical posts/ })).not.toBeChecked()
    expect(screen.getByRole('radio', { name: /Register account only/ })).not.toBeChecked()
    fireEvent.click(screen.getByRole('radio', { name: /Fetch all historical posts/ }))
    expect(await screen.findByRole('button', { name: 'Prepare collection' })).toBeInTheDocument()
    expect(screen.getByText(/Opening this panel sends nothing to the provider/)).toBeInTheDocument()
    expect(getUgcHistoricalCollection).toHaveBeenCalledWith('a1')
    expect(prepareUgcHistoricalCollection).not.toHaveBeenCalled()
    expect(approveUgcHistoricalCollection).not.toHaveBeenCalled()
    expect(requestUgcInfluencerCollection).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled()
  })

  it('registers the account only when asked, which unblocks the next step without a provider request', async () => {
    await reachCollectionStep()
    setUgcInfluencerCollectionMode.mockResolvedValue({ success: true, data: { initialCollectionMode: 'register_only' } })
    fireEvent.click(screen.getByRole('radio', { name: /Register account only/ }))
    expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: 'Register account only' }))
    expect(await screen.findByText('Collection choice saved')).toBeInTheDocument()
    expect(setUgcInfluencerCollectionMode).toHaveBeenCalledWith('a1', 'register_only')
    expect(requestUgcInfluencerCollection).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Continue' })).toBeEnabled()
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
    expect(screen.getByRole('button', { name: 'Finish' })).toBeEnabled()
    // Registering only is a collection choice. It does not change the automatic synchronization preference.
    expect(screen.getByRole('checkbox', { name: 'Automatically synchronize new posts' })).toBeChecked()
    fireEvent.click(screen.getByRole('button', { name: 'Finish' }))
    await screen.findByText(/Automatic synchronization was saved on/)
    expect(configureUgcInfluencerSchedule).toHaveBeenCalledWith('a1', { cadence: 'twice_daily_ist', enabled: true })
  })

  it('keeps an explicit off choice for automatic synchronization', async () => {
    await reachCollectionStep()
    setUgcInfluencerCollectionMode.mockResolvedValue({ success: true, data: { initialCollectionMode: 'register_only' } })
    fireEvent.click(screen.getByRole('radio', { name: /Register account only/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Register account only' }))
    await screen.findByText('Collection choice saved')
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
    fireEvent.click(screen.getByRole('checkbox', { name: 'Automatically synchronize new posts' }))
    expect(screen.getByRole('checkbox', { name: 'Automatically synchronize new posts' })).not.toBeChecked()
    fireEvent.click(screen.getByRole('button', { name: 'Finish' }))
    await screen.findByText(/Automatic synchronization was saved off/)
    expect(configureUgcInfluencerSchedule).toHaveBeenCalledWith('a1', { cadence: 'manual_only', enabled: false })
  })

  it('offers automatic synchronization on by default and never mentions authorization or cost', async () => {
    registerUgcInfluencer.mockResolvedValue({
      success: true,
      data: { account: { id: 'a1', creatorId: 'c1', onboardingStage: 'pending_verification' } },
    })
    renderWizard()
    expect(screen.getByRole('checkbox', { name: 'Automatically synchronize new posts' })).toBeChecked()
    expect(screen.getByText(/Sync schedule: 6:00 AM IST and 4:00 PM IST/)).toBeInTheDocument()
    expect(screen.queryByText(/authoriz|\$0\.|reservation cap|recurring/i)).not.toBeInTheDocument()
    fireEvent.change(screen.getByLabelText(/Instagram username/), { target: { value: '@New.Creator' } })
    fireEvent.click(screen.getByRole('button', { name: 'Review account' }))
    expect(screen.getByText(/On\. 6:00 AM IST and 4:00 PM IST/)).toBeInTheDocument()
    expect(screen.queryByText(/authoriz|\$0\.|recurring/i)).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Register influencer' }))
    await screen.findByText(/Verification has not started/)
    expect(screen.queryByText(/authoriz|\$0\.|reservation cap|recurring/i)).not.toBeInTheDocument()
  })
})
