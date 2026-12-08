import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import InfluencerOnboarding from './InfluencerOnboarding';

const registerUgcInfluencer = vi.fn();
const getUgcInfluencerStatus = vi.fn();
const requestUgcInfluencerVerification = vi.fn();
const finalizeUgcOnboarding = vi.fn();
const listUgcCreators = vi.fn();
const createUgcCreator = vi.fn();
const createUgcCreatorAccount = vi.fn();
const updateUgcCreator = vi.fn();

vi.mock('../../utils/adminApi', () => ({
  registerUgcInfluencer: (...args) => registerUgcInfluencer(...args),
  getUgcInfluencerStatus: (...args) => getUgcInfluencerStatus(...args),
  requestUgcInfluencerVerification: (...args) => requestUgcInfluencerVerification(...args),
  finalizeUgcOnboarding: (...args) => finalizeUgcOnboarding(...args),
  listUgcCreators: (...args) => listUgcCreators(...args),
  createUgcCreator: (...args) => createUgcCreator(...args),
  createUgcCreatorAccount: (...args) => createUgcCreatorAccount(...args),
  updateUgcCreator: (...args) => updateUgcCreator(...args),
}));

const pendingStatus = {
  success: true,
  data: {
    account: { id: 'a1', creatorId: 'c1', onboardingStage: 'pending_verification', automaticSynchronization: 'enabled' },
    identity: { verified: false, platformAccountId: null, username: null },
    operation: { status: 'not_started' },
    autoOnboarding: { enabled: true, finalizationStatus: 'pending' },
    historical: null,
    classificationSummary: { totalPosts: 0, queued: 0, classified: 0, failed: 0 },
    blockers: ['Identity is not verified.'],
  },
};

function renderWizard(props = {}) {
  return render(
    <MemoryRouter>
      <InfluencerOnboarding onClose={() => {}} {...props} />
    </MemoryRouter>,
  );
}

describe('4-step influencer onboarding wizard', () => {
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    registerUgcInfluencer.mockReset();
    getUgcInfluencerStatus.mockReset();
    requestUgcInfluencerVerification.mockReset();
    finalizeUgcOnboarding.mockReset();
    listUgcCreators.mockReset();
    createUgcCreator.mockReset();
    createUgcCreatorAccount.mockReset();
    updateUgcCreator.mockReset();
    listUgcCreators.mockResolvedValue({ success: true, data: { creators: [], total: 0 } });
    updateUgcCreator.mockResolvedValue({ success: true, data: {} });
    getUgcInfluencerStatus.mockResolvedValue(pendingStatus);
    sessionStorage.clear();
  });

  it('displays 4 steps only, shows automation notice, and removes collection/automation manual steps', () => {
    sessionStorage.setItem('ugc-onboarding-account', 'previous-account');
    renderWizard();
    expect(sessionStorage.getItem('ugc-onboarding-account')).toBeNull();
    expect(screen.getByRole('heading', { name: 'Account information' })).toBeInTheDocument();
    expect(screen.getByText('Step 01 / 04')).toBeInTheDocument();
    expect(screen.getByText('Step 1 of 4')).toBeInTheDocument();
    expect(screen.getByText(/After successful verification, all accessible historical posts will be collected automatically/)).toBeInTheDocument();
    expect(screen.queryByText(/Fetch latest 5 posts/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/^Collection$/)).not.toBeInTheDocument();
    expect(screen.queryByText(/^Automation$/)).not.toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'Automatically synchronize new posts' })).toBeChecked();
  });

  it('rejects arbitrary non-Instagram URL before registration', () => {
    renderWizard();
    fireEvent.change(screen.getByLabelText(/Instagram username/), { target: { value: 'https://example.com/creator' } });
    fireEvent.click(screen.getByRole('button', { name: 'Review account' }));
    expect(screen.getByRole('alert')).toHaveTextContent(/Instagram username or HTTPS profile URL/);
    expect(registerUgcInfluencer).not.toHaveBeenCalled();
  });

  it('shows scope & disclosures on Review and submits autoOnboarding flags with default sync ON', async () => {
    registerUgcInfluencer.mockResolvedValue({
      success: true,
      data: { account: { id: 'a1', creatorId: 'c1', onboardingStage: 'pending_verification' } },
    });
    renderWizard();
    fireEvent.change(screen.getByLabelText(/Display name/), { target: { value: 'Ananya Verma' } });
    fireEvent.change(screen.getByLabelText(/Instagram username/), { target: { value: '@New.Creator' } });
    fireEvent.change(screen.getByLabelText(/Tags/), { target: { value: 'launch, tech' } });
    fireEvent.click(screen.getByRole('button', { name: 'Review account' }));

    expect(screen.getByText('Step 02 / 04')).toBeInTheDocument();
    expect(screen.getByText('@new.creator')).toBeInTheDocument();
    expect(screen.getByText('All accessible public posts')).toBeInTheDocument();
    expect(screen.getByText('Automatically enabled')).toBeInTheDocument();
    expect(screen.getByText('6:00 AM IST and 4:00 PM IST, daily')).toBeInTheDocument();
    expect(screen.getByText(/Provider & AI model usage charges apply where applicable/)).toBeInTheDocument();
    expect(registerUgcInfluencer).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Register influencer' }));
    await waitFor(() => {
      expect(registerUgcInfluencer).toHaveBeenCalledWith(expect.objectContaining({
        identity: '@New.Creator',
        displayName: 'Ananya Verma',
        autoOnboarding: true,
        automaticSynchronization: true,
        classifyAfterCollection: true,
        initialCollectionMode: 'historical',
        tags: ['launch', 'tech'],
      }));
    });
    expect(await screen.findByText('Waiting for verification')).toBeInTheDocument();
    expect(screen.getByText('Step 03 / 04')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Continue' })).not.toBeInTheDocument();
  });

  it('preserves explicit automatic synchronization OFF choice and reflects Disabled on Finish', async () => {
    registerUgcInfluencer.mockResolvedValue({
      success: true,
      data: { account: { id: 'a1', creatorId: 'c1', onboardingStage: 'pending_verification' } },
    });
    requestUgcInfluencerVerification.mockResolvedValue({ success: true, data: { stage: 'initial_collection_pending' } });
    getUgcInfluencerStatus
      .mockResolvedValueOnce(pendingStatus)
      .mockResolvedValueOnce({
        success: true,
        data: {
          account: { id: 'a1', creatorId: 'c1', onboardingStage: 'initial_collection_pending', automaticSynchronization: 'disabled' },
          identity: { verified: true, platformAccountId: '80382460953', username: 'new.creator' },
          operation: { status: 'succeeded' },
          autoOnboarding: { enabled: true, finalizationStatus: 'completed', autoSyncEnabled: false },
          historical: { status: 'authorized', progress: { stored: 0 }, providerReportedPosts: 18 },
          classificationSummary: { totalPosts: 0, queued: 0, classified: 0, failed: 0 },
        },
      });

    renderWizard();
    fireEvent.change(screen.getByLabelText(/Instagram username/), { target: { value: '@New.Creator' } });
    fireEvent.click(screen.getByRole('checkbox', { name: 'Automatically synchronize new posts' }));
    expect(screen.getByRole('checkbox', { name: 'Automatically synchronize new posts' })).not.toBeChecked();

    fireEvent.click(screen.getByRole('button', { name: 'Review account' }));
    expect(screen.getByText('Manual only')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Register influencer' }));

    await waitFor(() => {
      expect(registerUgcInfluencer).toHaveBeenCalledWith(expect.objectContaining({
        autoOnboarding: true,
        automaticSynchronization: false,
      }));
    });
    await screen.findByText('Waiting for verification');

    fireEvent.click(screen.getByRole('button', { name: 'Request verification' }));
    expect(await screen.findByText('Successfully registered and verified')).toBeInTheDocument();
    expect(screen.getByText('Step 04 / 04')).toBeInTheDocument();
    const finishGrid = screen.getByLabelText('Onboarding finalization status');
    expect(within(finishGrid).getByText('Queued')).toBeInTheDocument();
    expect(within(finishGrid).getByText('Disabled')).toBeInTheDocument();
    expect(within(finishGrid).getByText(/Automatic classification enabled — waiting for collected posts/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'View collection progress' })).toHaveAttribute('href', '/ugc/admin/creators/c1?section=collection');
  });

  it('keeps failed verification on Step 3 with retry enabled and never shows Finish or Collection', async () => {
    registerUgcInfluencer.mockResolvedValue({
      success: true,
      data: { account: { id: 'a1', creatorId: 'c1', onboardingStage: 'pending_verification' } },
    });
    requestUgcInfluencerVerification.mockResolvedValue({
      success: false,
      status: 422,
      message: 'Public profile could not be resolved.',
    });
    getUgcInfluencerStatus
      .mockResolvedValueOnce(pendingStatus)
      .mockResolvedValueOnce({
        success: true,
        data: {
          ...pendingStatus.data,
          account: { id: 'a1', creatorId: 'c1', onboardingStage: 'verification_failed', automaticSynchronization: 'enabled' },
          operation: { status: 'failed' },
        },
      });

    renderWizard();
    fireEvent.change(screen.getByLabelText(/Instagram username/), { target: { value: 'missing.creator' } });
    fireEvent.click(screen.getByRole('button', { name: 'Review account' }));
    fireEvent.click(screen.getByRole('button', { name: 'Register influencer' }));
    await screen.findByText('Waiting for verification');

    fireEvent.click(screen.getByRole('button', { name: 'Request verification' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/could not be resolved/);
    expect(screen.getByText('Verification failed')).toBeInTheDocument();
    expect(screen.getByText('Step 03 / 04')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Retry verification' })).toBeEnabled();
    expect(screen.queryByText('Successfully registered and verified')).not.toBeInTheDocument();
  });

  it('surfaces real backend finalization failure on Step 4 with Retry finalization CTA', async () => {
    registerUgcInfluencer.mockResolvedValue({
      success: true,
      data: { account: { id: 'a1', creatorId: 'c1', onboardingStage: 'pending_verification' } },
    });
    requestUgcInfluencerVerification.mockResolvedValue({ success: true, data: { stage: 'verified' } });
    getUgcInfluencerStatus
      .mockResolvedValueOnce(pendingStatus)
      .mockResolvedValueOnce({
        success: true,
        data: {
          account: { id: 'a1', creatorId: 'c1', onboardingStage: 'verified', automaticSynchronization: 'enabled' },
          identity: { verified: true, platformAccountId: '80382460953', username: 'pause.creator' },
          operation: { status: 'succeeded' },
          autoOnboarding: {
            enabled: true,
            finalizationStatus: 'failed',
            finalizationMessage: 'Emergency pause prevented automatic collection startup.',
          },
          historical: null,
          classificationSummary: { totalPosts: 0, queued: 0, classified: 0, failed: 0 },
        },
      })
      .mockResolvedValueOnce({
        success: true,
        data: {
          account: { id: 'a1', creatorId: 'c1', onboardingStage: 'initial_collection_pending', automaticSynchronization: 'enabled' },
          identity: { verified: true, platformAccountId: '80382460953', username: 'pause.creator' },
          operation: { status: 'succeeded' },
          autoOnboarding: { enabled: true, finalizationStatus: 'completed' },
          historical: { status: 'collecting', progress: { stored: 4 }, providerReportedPosts: 20 },
          classificationSummary: { totalPosts: 4, queued: 4, classified: 0, failed: 0 },
        },
      });
    finalizeUgcOnboarding.mockResolvedValue({ success: true, data: { finalizationStatus: 'completed' } });

    renderWizard();
    fireEvent.change(screen.getByLabelText(/Instagram username/), { target: { value: 'pause.creator' } });
    fireEvent.click(screen.getByRole('button', { name: 'Review account' }));
    fireEvent.click(screen.getByRole('button', { name: 'Register influencer' }));
    await screen.findByText('Waiting for verification');

    fireEvent.click(screen.getByRole('button', { name: 'Request verification' }));
    expect(await screen.findByText('Finalization failed')).toBeInTheDocument();
    expect(screen.getByText(/Emergency pause prevented automatic collection startup/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Retry finalization' }));
    await waitFor(() => {
      expect(finalizeUgcOnboarding).toHaveBeenCalledWith('a1');
    });
    expect(await screen.findByText('Collecting')).toBeInTheDocument();
    expect(screen.getByText('4 collected posts queued for AI genre classification.')).toBeInTheDocument();
  });

  it('preserves YouTube channel registration and Accountless creator creation paths', async () => {
    createUgcCreator.mockResolvedValue({
      success: true,
      data: { creator: { id: 'c-yt', displayName: 'Campus YT', organizationName: 'NIT' } },
    });
    createUgcCreatorAccount.mockResolvedValue({
      success: true,
      data: { account: { id: 'a-yt', platform: 'youtube' } },
    });

    const { unmount } = renderWizard();
    fireEvent.change(screen.getByLabelText('Platform'), { target: { value: 'youtube' } });
    fireEvent.change(screen.getByLabelText(/Display name/), { target: { value: 'Campus YT' } });
    fireEvent.change(screen.getByLabelText(/YouTube channel URL/), { target: { value: '@campusyt' } });
    fireEvent.click(screen.getByRole('button', { name: 'Review YouTube channel' }));
    fireEvent.click(screen.getByRole('button', { name: 'Register YouTube channel' }));

    expect(await screen.findByRole('heading', { name: 'Identity verification' })).toBeInTheDocument();
    expect(screen.getByText('Step 3 of 4')).toBeInTheDocument();
    expect(screen.queryByText('Successfully registered and verified')).not.toBeInTheDocument();
    expect(createUgcCreatorAccount).toHaveBeenCalledWith('c-yt', {
      profileUrl: 'https://www.youtube.com/@campusyt', deferYouTubeVerification: true,
    });
    expect(registerUgcInfluencer).not.toHaveBeenCalled();

    const status = (operation, identity = { verified: false }, extra = {}) => ({
      success: true, data: {
        account: { id: 'a-yt', creatorId: 'c-yt', platform: 'youtube', automaticSynchronization: 'enabled' },
        identity, operation, ...extra,
      },
    });
    requestUgcInfluencerVerification.mockResolvedValue({ success: true, data: { stage: 'queued' } });
    getUgcInfluencerStatus.mockResolvedValue(status({ status: 'failed', retryable: true }));
    fireEvent.click(screen.getByRole('button', { name: 'Request verification' }));
    expect(await screen.findByRole('button', { name: 'Retry verification' })).toBeEnabled();
    expect(screen.queryByText('Successfully registered and verified')).not.toBeInTheDocument();

    vi.useFakeTimers();
    getUgcInfluencerStatus.mockResolvedValue(status({ status: 'queued' }));
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Retry verification' })); });
    expect(screen.getByRole('button', { name: 'Verification queued' })).toBeDisabled();
    getUgcInfluencerStatus.mockResolvedValue(status({ status: 'queued', retryable: true, title: 'Temporary provider failure',
      message: 'YouTube did not answer in time. Recovery is scheduled.', nextRetryAt: '2026-12-08T10:00:00.000Z' }));
    await act(async () => { await vi.advanceTimersByTimeAsync(4000); });
    expect(screen.getByText('Temporary provider failure')).toBeInTheDocument();
    expect(screen.getByText(/Next retry: .* IST/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Retry verification' })).toBeEnabled();
    getUgcInfluencerStatus.mockResolvedValue(status({ status: 'verifying' }));
    await act(async () => { await vi.advanceTimersByTimeAsync(4000); });
    expect(screen.getByRole('progressbar', { name: 'Identity verification progress' })).toBeInTheDocument();
    expect(screen.queryByText('Successfully registered and verified')).not.toBeInTheDocument();

    getUgcInfluencerStatus.mockResolvedValue(status({ status: 'verified' }, {
      verified: true, username: '@campusyt', displayName: 'Campus TV', platformAccountId: 'UCfixture',
      canonicalProfileUrl: 'https://www.youtube.com/channel/UCfixture', biography: 'Campus public channel',
    }, {
      youtubeCollection: { status: 'processing', pagesCollected: 2, officialCategoriesCollected: 7 },
      youtubeClassification: 'approval_pending',
    }));
    await act(async () => { await vi.advanceTimersByTimeAsync(4000); });
    expect(screen.getByText('Successfully registered and verified')).toBeInTheDocument();
    expect(screen.getByText('Step 4 of 4')).toBeInTheDocument();
    expect(screen.getByText('Campus TV')).toBeInTheDocument();
    expect(screen.getByText('7 categorized')).toBeInTheDocument();
    expect(screen.queryByText('Approval pending')).not.toBeInTheDocument();
    expect(screen.queryByText('AI genre classification')).not.toBeInTheDocument();
    expect(screen.getByText(/Genre source: YouTube/)).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Historical video collection progress' })).toBeInTheDocument();
    expect(requestUgcInfluencerVerification).toHaveBeenCalledTimes(2);
    expect(finalizeUgcOnboarding).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    vi.useRealTimers();
    unmount();

    createUgcCreator.mockResolvedValue({
      success: true,
      data: { creator: { id: 'c-only', displayName: 'No Social Yet', organizationName: '' } },
    });
    renderWizard();
    fireEvent.click(screen.getByRole('button', { name: 'Create creator without social account' }));
    fireEvent.change(screen.getByLabelText(/Display name/), { target: { value: 'No Social Yet' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create creator' }));

    expect(await screen.findByText(/Creator record saved without a linked social account/)).toBeInTheDocument();
    expect(registerUgcInfluencer).not.toHaveBeenCalled();
  });
});
