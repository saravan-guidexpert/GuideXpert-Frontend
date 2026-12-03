import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import InfluencerOnboarding from './InfluencerOnboarding'

const registerUgcInfluencer = vi.fn()
const getUgcInfluencerStatus = vi.fn()
const requestUgcInfluencerVerification = vi.fn()

vi.mock('../../utils/adminApi', () => ({
  registerUgcInfluencer: (...args) => registerUgcInfluencer(...args),
  getUgcInfluencerStatus: (...args) => getUgcInfluencerStatus(...args),
  requestUgcInfluencerVerification: (...args) => requestUgcInfluencerVerification(...args),
  requestUgcInfluencerCollection: vi.fn(),
  configureUgcInfluencerSchedule: vi.fn(async () => ({ success: true, data: {} })),
}))

const pendingStatus = {
  success: true,
  data: {
    account: { onboardingStage: 'pending_verification', creatorId: 'c1' },
    verificationAuthorization: { status: 'missing', persisted: false },
    collectionAuthorization: { status: 'missing', persisted: false },
    operation: { status: 'not_started' },
    identity: { verified: false, platformAccountId: null, username: null },
    baselineAvailable: false,
    recurringAuthorization: { status: 'missing' },
    blockers: ['Identity is not verified.', 'Recurring collection is not authorized.'],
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
    sessionStorage.clear()
    getUgcInfluencerStatus.mockResolvedValue(pendingStatus)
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
})
