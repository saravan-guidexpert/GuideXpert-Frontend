import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { AuthContext } from '../../contexts/AuthContext';

const mockApi = {
  getUgcStatus: vi.fn(async () => ({ success: true, data: { enabled: true, mode: 'metadata-only' } })),
  listUgcCreators: vi.fn(),
  listUgcInfluencers: vi.fn(),
  listUgcAnalyticsCreators: vi.fn(),
  getUgcAnalyticsOverview: vi.fn(),
  getUgcOperationsOverview: vi.fn(),
  getUgcOperationsHistory: vi.fn(),
  getUgcAutomationOverview: vi.fn(),
  getUgcGenreWorkspace: vi.fn(),
  getUgcGenreQueue: vi.fn(),
  postUgcGenreReview: vi.fn(),
  getUgcCreator: vi.fn(),
  getUgcAnalyticsCreator: vi.fn(),
  getUgcCreatorGenrePortfolio: vi.fn(),
  listUgcAnalyticsContent: vi.fn(),
  createUgcCreator: vi.fn(),
  createUgcCreatorAccount: vi.fn(),
  updateUgcCreator: vi.fn(),
  updateUgcCreatorAccount: vi.fn(),
  archiveUgcCreator: vi.fn(),
  restoreUgcCreator: vi.fn(),
  archiveUgcCreatorAccount: vi.fn(),
  restoreUgcCreatorAccount: vi.fn(),
  registerUgcInfluencer: vi.fn(),
  getUgcInfluencerStatus: vi.fn(),
  requestUgcInfluencerVerification: vi.fn(),
  requestUgcInfluencerCollection: vi.fn(),
  configureUgcInfluencerSchedule: vi.fn(),
  updateUgcInfluencer: vi.fn(),
  archiveUgcInfluencer: vi.fn(),
  postUgcOperation: vi.fn(),
  setUgcInfluencerCollectionMode: vi.fn(),
  getUgcHistoricalCollection: vi.fn(),
  prepareUgcHistoricalCollection: vi.fn(),
  approveUgcHistoricalCollection: vi.fn(),
  cancelUgcHistoricalCollection: vi.fn(),
};

vi.mock('../../utils/adminApi', () => ({
  getUgcStatus: (...a) => mockApi.getUgcStatus(...a),
  listUgcCreators: (...a) => mockApi.listUgcCreators(...a),
  listUgcInfluencers: (...a) => mockApi.listUgcInfluencers(...a),
  listUgcAnalyticsCreators: (...a) => mockApi.listUgcAnalyticsCreators(...a),
  getUgcAnalyticsOverview: (...a) => mockApi.getUgcAnalyticsOverview(...a),
  getUgcOperationsOverview: (...a) => mockApi.getUgcOperationsOverview(...a),
  getUgcOperationsHistory: (...a) => mockApi.getUgcOperationsHistory(...a),
  getUgcAutomationOverview: (...a) => mockApi.getUgcAutomationOverview(...a),
  getUgcGenreWorkspace: (...a) => mockApi.getUgcGenreWorkspace(...a),
  getUgcGenreQueue: (...a) => mockApi.getUgcGenreQueue(...a),
  postUgcGenreReview: (...a) => mockApi.postUgcGenreReview(...a),
  getUgcCreator: (...a) => mockApi.getUgcCreator(...a),
  getUgcAnalyticsCreator: (...a) => mockApi.getUgcAnalyticsCreator(...a),
  getUgcCreatorGenrePortfolio: (...a) => mockApi.getUgcCreatorGenrePortfolio(...a),
  listUgcAnalyticsContent: (...a) => mockApi.listUgcAnalyticsContent(...a),
  createUgcCreator: (...a) => mockApi.createUgcCreator(...a),
  createUgcCreatorAccount: (...a) => mockApi.createUgcCreatorAccount(...a),
  updateUgcCreator: (...a) => mockApi.updateUgcCreator(...a),
  updateUgcCreatorAccount: (...a) => mockApi.updateUgcCreatorAccount(...a),
  archiveUgcCreator: (...a) => mockApi.archiveUgcCreator(...a),
  restoreUgcCreator: (...a) => mockApi.restoreUgcCreator(...a),
  archiveUgcCreatorAccount: (...a) => mockApi.archiveUgcCreatorAccount(...a),
  restoreUgcCreatorAccount: (...a) => mockApi.restoreUgcCreatorAccount(...a),
  registerUgcInfluencer: (...a) => mockApi.registerUgcInfluencer(...a),
  getUgcInfluencerStatus: (...a) => mockApi.getUgcInfluencerStatus(...a),
  requestUgcInfluencerVerification: (...a) => mockApi.requestUgcInfluencerVerification(...a),
  requestUgcInfluencerCollection: (...a) => mockApi.requestUgcInfluencerCollection(...a),
  configureUgcInfluencerSchedule: (...a) => mockApi.configureUgcInfluencerSchedule(...a),
  updateUgcInfluencer: (...a) => mockApi.updateUgcInfluencer(...a),
  archiveUgcInfluencer: (...a) => mockApi.archiveUgcInfluencer(...a),
  postUgcOperation: (...a) => mockApi.postUgcOperation(...a),
  setUgcInfluencerCollectionMode: (...a) => mockApi.setUgcInfluencerCollectionMode(...a),
  getUgcHistoricalCollection: (...a) => mockApi.getUgcHistoricalCollection(...a),
  prepareUgcHistoricalCollection: (...a) => mockApi.prepareUgcHistoricalCollection(...a),
  approveUgcHistoricalCollection: (...a) => mockApi.approveUgcHistoricalCollection(...a),
  cancelUgcHistoricalCollection: (...a) => mockApi.cancelUgcHistoricalCollection(...a),
}));

import InfluencerManagement from './InfluencerManagement';
import UgcCreatorAnalyticsPage from './analytics/CreatorPage';
import UgcCreatorsRedirect from './workspace/UgcCreatorsRedirect';
import UgcLegacyRedirect from './workspace/UgcLegacyRedirect';
import UgcWorkspaceLayout from './workspace/UgcWorkspaceLayout';

function seedDefaultFixtures() {
  mockApi.getUgcStatus.mockResolvedValue({ success: true, data: { enabled: true, mode: 'metadata-only' } });
  mockApi.listUgcCreators.mockResolvedValue({
    success: true,
    data: {
      total: 2,
      page: 1,
      limit: 100,
      creators: [
        {
          id: 'c-multi',
          displayName: 'Ananya Studio',
          organizationName: 'GuideXpert Media',
          notes: 'Flagship creator',
          status: 'active',
          accountCount: 2,
          accounts: [
            { id: 'ig-1', creatorId: 'c-multi', platform: 'instagram', handle: 'ananya_ig', canonicalProfileUrl: 'https://www.instagram.com/ananya_ig/', identityStatus: 'verified', status: 'active' },
            { id: 'yt-1', creatorId: 'c-multi', platform: 'youtube', handle: 'ananya_yt', canonicalProfileUrl: 'https://www.youtube.com/@ananya_yt', identityStatus: 'pending_verification', status: 'active' },
          ],
          updatedAt: '2026-12-05T10:00:00.000Z',
        },
        {
          id: 'c-ig-only',
          displayName: 'Rohan Talks',
          organizationName: '',
          notes: '',
          status: 'active',
          accountCount: 1,
          accounts: [
            { id: 'ig-2', creatorId: 'c-ig-only', platform: 'instagram', handle: 'rohantalks', canonicalProfileUrl: 'https://www.instagram.com/rohantalks/', identityStatus: 'verified', status: 'active' },
          ],
          updatedAt: '2026-12-04T10:00:00.000Z',
        },
      ],
    },
  });
  mockApi.listUgcInfluencers.mockResolvedValue({
    success: true,
    data: {
      total: 2,
      summary: { registered: 2, verified: 2, monitored: 1, pendingVerification: 0, pendingInitialCollection: 0 },
      collectionAdmission: { eligible: true, message: 'Initial collection runs as soon as the influencer is verified.' },
      influencers: [
        {
          id: 'ig-1',
          creatorId: 'c-multi',
          displayName: 'Ananya Studio',
          username: 'ananya_ig',
          platform: 'instagram',
          identityStatus: 'verified',
          status: 'active',
          priority: 'high',
          tags: ['neet', 'edtech'],
          followers: 12500,
          followersAvailable: true,
          providerReportedPosts: 40,
          providerReportedPostsAvailable: true,
          collectedContent: 20,
          latestCollectionStatus: 'completed',
          automaticSynchronization: 'enabled',
          cadence: 'twice_daily_ist',
          lastSuccessfulSynchronization: '2026-12-05T00:30:00.000Z',
          nextEligibleSynchronization: '2026-12-05T10:30:00.000Z',
          historicalCollection: { status: 'collecting', stored: 12, reported: 40, message: 'Batch 2 running.' },
        },
        {
          id: 'ig-2',
          creatorId: 'c-ig-only',
          displayName: 'Rohan Talks',
          username: 'rohantalks',
          platform: 'instagram',
          identityStatus: 'verified',
          status: 'active',
          priority: 'normal',
          tags: [],
          followers: 800,
          followersAvailable: true,
          providerReportedPosts: 10,
          providerReportedPostsAvailable: true,
          collectedContent: 5,
          latestCollectionStatus: 'completed',
          automaticSynchronization: 'paused',
          cadence: 'twice_daily_ist',
          lastSuccessfulSynchronization: '2026-12-04T00:30:00.000Z',
          nextEligibleSynchronization: null,
        },
      ],
    },
  });
  mockApi.listUgcAnalyticsCreators.mockResolvedValue({
    success: true,
    data: {
      creators: [
        {
          creatorId: 'c-multi',
          collected: { tracked: 25 },
          accounts: [
            { accountId: 'ig-1', platform: 'instagram', followers: { value: 12500, availability: 'present' }, subscribers: { availability: 'unsupported' }, providerReportedContentCount: { value: 40, availability: 'present' } },
            { accountId: 'yt-1', platform: 'youtube', followers: { availability: 'unsupported' }, subscribers: { value: 250000, availability: 'present' }, providerReportedContentCount: { value: 120, availability: 'present' } },
          ],
        },
      ],
    },
  });
  mockApi.getUgcAnalyticsOverview.mockResolvedValue({
    success: true,
    data: {
      overview: {
        activeCreators: 2,
        totalRegisteredAccounts: 3,
        instagramAccounts: 2,
        youtubeAccounts: 1,
        verifiedAccounts: 2,
        pendingVerificationAccounts: 1,
        collectedContent: 30,
        collectedByPlatform: { instagram: 25, youtube: 5 },
        automaticTracking: { enabled: 1, paused: 1, disabled: 0, eligible: 2 },
      },
    },
  });
  mockApi.getUgcOperationsOverview.mockResolvedValue({
    success: true,
    data: { accounts: [{ accountId: 'ig-2', schedule: { automatic: 'paused' } }] },
  });
  mockApi.getUgcOperationsHistory.mockResolvedValue({
    success: true,
    data: {
      history: [
        { id: 'sync-1', accountId: 'ig-2', handle: 'rohantalks', scope: 'content', status: 'failed', completedAt: '2026-12-04T12:00:00.000Z', error: { code: 'provider_timeout', message: 'Timed out' } },
      ],
    },
  });
  mockApi.getUgcAutomationOverview.mockResolvedValue({
    success: true,
    data: {
      settings: { paused: { active: false }, emergencyStop: { active: false } },
      effective: { sync: { ok: true }, classification: { ok: true } },
      sync: { schedule: { nextWindowAt: '2026-12-05T10:30:00.000Z' } },
      accounts: { rows: [{ accountId: 'ig-2', automaticSync: { enabled: true, paused: true, consecutiveFailures: 2, pauseReason: 'operator_paused' } }] },
    },
  });
  mockApi.getUgcGenreWorkspace.mockResolvedValue({
    success: true,
    data: { influencers: [{ creatorId: 'c-multi', dominantGenre: 'education_learning' }] },
  });
}

function LocationProbe() {
  const loc = useLocation();
  return <div data-testid="location-probe">{`${loc.pathname}${loc.search}`}</div>;
}

function renderWorkspace(path = '/ugc/admin/influencers', user = { username: 'admin', isSuperAdmin: false, sectionAccess: ['ugc'] }) {
  return render(
    <AuthContext.Provider value={{ user, isAuthenticated: true, logout: vi.fn() }}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/ugc/admin" element={<UgcWorkspaceLayout />}>
            <Route path="influencers" element={<InfluencerManagement />} />
            <Route path="influencers/:creatorId" element={<UgcCreatorAnalyticsPage />} />
            <Route path="creators" element={<UgcCreatorsRedirect />} />
            <Route path="creators/:creatorId" element={<UgcCreatorAnalyticsPage />} />
            <Route path="accounts/:accountId" element={<h1>Account analytics view</h1>} />
            <Route path="sync" element={<h1>Sync center</h1>} />
            <Route path="automation" element={<h1>Automation settings</h1>} />
            <Route path="comparisons" element={<h1>Comparison view</h1>} />
          </Route>
          <Route path="/ugc-admin" element={<UgcLegacyRedirect />} />
          <Route path="/ugc-admin/*" element={<UgcLegacyRedirect />} />
        </Routes>
        <LocationProbe />
      </MemoryRouter>
    </AuthContext.Provider>,
  );
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('Unified Influencer Management Workspace', () => {
  const directorySources = ['listUgcInfluencers', 'listUgcCreators', 'listUgcAnalyticsCreators', 'getUgcAnalyticsOverview',
    'getUgcOperationsOverview', 'getUgcOperationsHistory', 'getUgcGenreWorkspace'];
  const callCounts = () => Object.fromEntries(directorySources.map((name) => [name, mockApi[name].mock.calls.length]));

  it('switching between Directory and Tracking loads only the automation overview', async () => {
    seedDefaultFixtures();
    renderWorkspace('/ugc/admin/influencers');
    expect(await screen.findByText('Ananya Studio')).toBeInTheDocument();
    const loaded = callCounts();
    expect(Object.values(loaded).every((count) => count >= 1)).toBe(true);
    expect(mockApi.getUgcAutomationOverview).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Tracking' }));
    expect(await screen.findByRole('heading', { name: 'Tracking & monitoring' })).toBeInTheDocument();
    await waitFor(() => expect(mockApi.getUgcAutomationOverview).toHaveBeenCalledTimes(1));
    expect(await screen.findByRole('button', { name: 'Resume tracking for @rohantalks' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Directory' }));
    expect(await screen.findByText('Ananya Studio')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Tracking' }));
    expect(await screen.findByRole('heading', { name: 'Tracking & monitoring' })).toBeInTheDocument();
    expect(callCounts()).toEqual(loaded);
    expect(mockApi.getUgcAutomationOverview).toHaveBeenCalledTimes(1);
  });

  it('regaining window focus reloads the directory only once it is a minute old', async () => {
    seedDefaultFixtures();
    let now = Date.parse('2026-12-05T10:00:00.000Z');
    const clock = vi.spyOn(Date, 'now').mockImplementation(() => now);
    try {
      renderWorkspace('/ugc/admin/influencers');
      expect(await screen.findByText('Ananya Studio')).toBeInTheDocument();
      const loaded = callCounts();
      now += 30000;
      fireEvent(window, new Event('focus'));
      await new Promise((resolve) => setTimeout(resolve, 20));
      expect(callCounts()).toEqual(loaded);
      now += 31000;
      fireEvent(window, new Event('focus'));
      await waitFor(() => expect(mockApi.getUgcGenreWorkspace.mock.calls.length).toBe(loaded.getUgcGenreWorkspace + 1));
      expect(await screen.findByText('Ananya Studio')).toBeInTheDocument();
      // A lifecycle change still reloads at once.
      window.dispatchEvent(new Event('ugc-account-lifecycle-changed'));
      await waitFor(() => expect(mockApi.getUgcGenreWorkspace.mock.calls.length).toBe(loaded.getUgcGenreWorkspace + 2));
    } finally {
      clock.mockRestore();
    }
  });

  it('removes Creators from the sidebar and redirects legacy /creators URLs preserving query params', async () => {
    seedDefaultFixtures();
    renderWorkspace('/ugc/admin/creators?q=ananya&platform=instagram');
    expect(await screen.findByRole('heading', { name: 'Influencers' })).toBeInTheDocument();
    expect(screen.getByTestId('location-probe')).toHaveTextContent('/ugc/admin/influencers?q=ananya&platform=instagram');
    expect(screen.getByRole('link', { name: 'Influencers' })).toHaveAttribute('href', '/ugc/admin/influencers');
    expect(screen.queryByRole('link', { name: 'Creators' })).not.toBeInTheDocument();
  });

  it('redirects /ugc-admin/manage directly to /ugc/admin/influencers', async () => {
    seedDefaultFixtures();
    renderWorkspace('/ugc-admin/manage?view=accounts');
    expect(await screen.findByRole('heading', { name: 'Connected accounts' })).toBeInTheDocument();
    expect(screen.getByTestId('location-probe')).toHaveTextContent('/ugc/admin/influencers?view=accounts');
  });

  it('renders Directory with creators grouped, separate IG/YT audience counts, genre, tags, priority, and historical progress', async () => {
    seedDefaultFixtures();
    renderWorkspace('/ugc/admin/influencers');
    expect(await screen.findByText('Ananya Studio')).toBeInTheDocument();
    expect(screen.getByText('GuideXpert Media')).toBeInTheDocument();
    expect(screen.getByText('@ananya_ig · instagram')).toBeInTheDocument();
    expect(screen.getByText('@ananya_yt · youtube')).toBeInTheDocument();
    expect(screen.getByText((_, node) => node?.classList?.contains('ugc-aud-item') && node.textContent === '12,500 followers')).toBeInTheDocument();
    expect(screen.getByText((_, node) => node?.classList?.contains('ugc-aud-item') && node.textContent === '250K subscribers')).toBeInTheDocument();
    // Never combines IG followers + YT subscribers (12500 + 250000 = 262,500)
    expect(screen.queryByText(/262,?500/)).not.toBeInTheDocument();
    expect(screen.getByText('high')).toBeInTheDocument();
    expect(screen.getByText('#neet')).toBeInTheDocument();
    expect(screen.getByText('Education and Learning')).toBeInTheDocument();
    expect(screen.getByText('1 verified · 1 pending')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Historical collecting' })).toBeInTheDocument();
  });

  it('supports search, filters, sorting, and Accounts + Tracking views without unintended provider calls', async () => {
    seedDefaultFixtures();
    renderWorkspace('/ugc/admin/influencers');
    await screen.findByText('Ananya Studio');

    // Filter by search
    fireEvent.change(screen.getByLabelText(/Search by name/), { target: { value: 'rohantalks' } });
    fireEvent.click(screen.getByRole('button', { name: 'Apply' }));
    expect(screen.queryByText('Ananya Studio')).not.toBeInTheDocument();
    expect(screen.getByText('Rohan Talks')).toBeInTheDocument();

    // Reset filters
    fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
    expect(screen.getByText('Ananya Studio')).toBeInTheDocument();

    // Switch to Accounts view
    fireEvent.click(screen.getByRole('button', { name: 'Accounts' }));
    expect(await screen.findByRole('heading', { name: 'Connected accounts' })).toBeInTheDocument();
    expect(screen.getByText('@ananya_yt')).toBeInTheDocument();

    // Switch to Tracking view and pause/resume
    fireEvent.click(screen.getByRole('button', { name: 'Tracking' }));
    expect(await screen.findByRole('heading', { name: 'Tracking & monitoring' })).toBeInTheDocument();
    expect(screen.getByText('2 consecutive')).toBeInTheDocument();
    expect(screen.getByText('provider timeout')).toBeInTheDocument();

    mockApi.configureUgcInfluencerSchedule.mockResolvedValue({ success: true, data: { message: 'Resumed.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Configure auto sync' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Collect automatically' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => {
      expect(mockApi.configureUgcInfluencerSchedule).toHaveBeenCalledWith('yt-1', { cadence: 'twice_daily_ist', enabled: true, paused: false });
    });
    fireEvent.click(screen.getByRole('button', { name: 'Resume tracking for @rohantalks' }));
    await waitFor(() => {
      expect(mockApi.configureUgcInfluencerSchedule).toHaveBeenCalledWith('ig-2', { cadence: 'twice_daily_ist', enabled: true, paused: false });
    });

    // Zero unintended provider execution calls during navigation/filtering
    expect(mockApi.requestUgcInfluencerVerification).not.toHaveBeenCalled();
    expect(mockApi.requestUgcInfluencerCollection).not.toHaveBeenCalled();
    expect(mockApi.postUgcOperation).not.toHaveBeenCalled();
  });

  it('supports linking a YouTube account to an existing creator without duplicating the creator', async () => {
    seedDefaultFixtures();
    mockApi.createUgcCreatorAccount.mockResolvedValue({
      success: true,
      data: { account: { id: 'yt-new', creatorId: 'c-ig-only', platform: 'youtube' } },
    });
    renderWorkspace('/ugc/admin/influencers');
    await screen.findByText('Rohan Talks');

    fireEvent.click(screen.getByRole('button', { name: 'Add influencer' }));
    const dialog = screen.getByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Existing creator' }));
    fireEvent.change(within(dialog).getByLabelText('Existing creator'), { target: { value: 'c-ig-only' } });
    fireEvent.change(within(dialog).getByLabelText('Platform'), { target: { value: 'youtube' } });
    fireEvent.change(within(dialog).getByLabelText('YouTube channel URL'), { target: { value: 'https://www.youtube.com/@rohantalks' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Review YouTube channel' }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Register YouTube channel' }));

    await waitFor(() => {
      expect(mockApi.createUgcCreatorAccount).toHaveBeenCalledWith('c-ig-only', { profileUrl: 'https://www.youtube.com/@rohantalks', deferYouTubeVerification: true });
    });
    expect(mockApi.createUgcCreator).not.toHaveBeenCalled();
    expect(await screen.findByText(/pending verification/i)).toBeInTheDocument();
  });

  it('supports creating a creator without a social account as a secondary action', async () => {
    seedDefaultFixtures();
    mockApi.createUgcCreator.mockResolvedValue({
      success: true,
      data: { creator: { id: 'c-new', displayName: 'Campus Brand', organizationName: 'NIAT', status: 'active', accounts: [] } },
    });
    renderWorkspace('/ugc/admin/influencers');
    await screen.findByText('Ananya Studio');

    fireEvent.click(screen.getByRole('button', { name: 'Add influencer' }));
    fireEvent.click(screen.getByRole('button', { name: 'Create creator without social account' }));
    fireEvent.change(screen.getByLabelText('Display name'), { target: { value: 'Campus Brand' } });
    fireEvent.change(screen.getByLabelText('Organization or brand'), { target: { value: 'NIAT' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create creator' }));

    await waitFor(() => {
      expect(mockApi.createUgcCreator).toHaveBeenCalledWith({ displayName: 'Campus Brand', organizationName: 'NIAT', notes: '' });
    });
    expect(await screen.findByText(/without a linked social account/i)).toBeInTheDocument();
  });

  it('distinguishes creator archival from account archival with explicit confirmation dialogs', async () => {
    seedDefaultFixtures();
    mockApi.archiveUgcInfluencer.mockResolvedValue({ success: true, data: {} });
    mockApi.archiveUgcCreator.mockResolvedValue({ success: true, data: {} });
    renderWorkspace('/ugc/admin/influencers');
    await screen.findByText('Ananya Studio');

    // Archive account action
    fireEvent.click(screen.getByRole('button', { name: 'Account actions for Ananya Studio' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Account operations' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Archive account' }));
    expect(await screen.findByRole('dialog', { name: /Archive @ananya_ig/ })).toBeInTheDocument();
    expect(screen.getByText(/parent creator and other connected accounts stay active/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Archive account' }));
    await waitFor(() => expect(mockApi.archiveUgcInfluencer).toHaveBeenCalledWith('ig-1'));

    // Archive creator action
    fireEvent.click(screen.getByRole('button', { name: 'Account actions for Ananya Studio' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Account operations' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Archive creator' }));
    expect(await screen.findByRole('dialog', { name: /Archive creator "Ananya Studio"/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Archive creator' }));
    await waitFor(() => expect(mockApi.archiveUgcCreator).toHaveBeenCalledWith('c-multi'));
  });

  it('renders unified influencer detail sections including Connected Accounts, Genre Intelligence analytics, Collection & Sync, and Settings', async () => {
    seedDefaultFixtures();
    mockApi.getUgcCreator.mockResolvedValue({
      success: true,
      data: {
        creator: {
          id: 'c-multi',
          displayName: 'Ananya Studio',
          organizationName: 'GuideXpert Media',
          notes: 'Flagship creator',
          status: 'active',
          accounts: [
            { id: 'ig-1', platform: 'instagram', handle: 'ananya_ig', canonicalProfileUrl: 'https://www.instagram.com/ananya_ig/', identityStatus: 'verified', status: 'active' },
            { id: 'yt-1', platform: 'youtube', handle: 'ananya_yt', canonicalProfileUrl: 'https://www.youtube.com/@ananya_yt', identityStatus: 'pending_verification', status: 'active' },
          ],
        },
      },
    });
    mockApi.getUgcAnalyticsCreator.mockResolvedValue({
      success: true,
      data: {
        creatorOverview: {
          creator: { id: 'c-multi', displayName: 'Ananya Studio' },
          accounts: [
            {
              accountOverview: {
                account: { id: 'ig-1', creatorId: 'c-multi', platform: 'instagram', identityStatus: 'verified', profileUrl: 'https://www.instagram.com/ananya_ig/' },
                profile: { handle: { availability: 'present', value: 'ananya_ig' }, biography: { availability: 'present', value: 'Bio' } },
                providerReported: { followers: { availability: 'present', value: 12500 }, following: { availability: 'present', value: 200 }, contentCount: { availability: 'present', value: 40 } },
                collected: { tracked: 20, owned: 18, collaboratorAssociated: 2 },
              },
              engagement: { followerBased: { status: 'present', meanOfIndividualRates: { status: 'present', value: 4.5 } } },
              performance: { likes: { sum: 1000, average: 50 }, comments: { sum: 100, average: 5 }, views: { sum: 5000, contributingCount: 10 }, topPerforming: { items: [] } },
              formats: { items: [] },
              growth: { account: { followers: { observations: 1, series: [] } } },
              genres: { availability: 'present', dominant: { genre: 'education_learning', status: 'present' }, sample: { content: 20, classified: 15, unclassified: 5, reviewRequired: 1, pending: 0 }, distribution: [{ genre: 'education_learning', name: 'Education and Learning', count: 15 }] },
              dataQuality: {},
            },
          ],
        },
      },
    });
    mockApi.getUgcCreatorGenrePortfolio.mockResolvedValue({
      success: true,
      data: { genrePortfolio: {
        collected: 20,
        classified: 15,
        minimumNicheSample: 5,
        views: { sum: 5000, contributingCount: 10 },
        distribution: [{ genre: 'education_learning', name: 'Education and Learning', count: 15 }],
        performance: [{ genre: 'education_learning', views: { sum: 5000, average: 500, contributingCount: 10 } }],
      } },
    });
    mockApi.getUgcHistoricalCollection.mockResolvedValue({ success: true, data: { activated: true, verified: true, collection: null } });
    mockApi.updateUgcCreator.mockResolvedValue({ success: true, data: { creator: { id: 'c-multi', displayName: 'Ananya Studio', organizationName: 'New Org', status: 'active', accounts: [] } } });

    renderWorkspace('/ugc/admin/creators/c-multi');
    expect(await screen.findByRole('heading', { name: 'Ananya Studio' })).toBeInTheDocument();
    expect(screen.getByText('GuideXpert Media')).toBeInTheDocument();

    // Connected Accounts tab
    fireEvent.click(screen.getByRole('button', { name: 'Connected Accounts' }));
    expect(await screen.findByRole('heading', { name: 'Connected platform accounts' })).toBeInTheDocument();
    expect(screen.getByText('@ananya_yt')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Genre Intelligence' }));
    expect(await screen.findByRole('heading', { name: 'Genre intelligence.' })).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'Content portfolio' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Open Human review' })).toHaveAttribute('href', '/ugc/admin/genres/review');
    expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument();
    expect(mockApi.getUgcGenreQueue).not.toHaveBeenCalled();
    expect(mockApi.listUgcAnalyticsContent).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Avg. views' }));
    expect(screen.getByRole('img', { name: /Avg. views: 500.*10 posts with view data/ })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Date range' }));
    fireEvent.click(screen.getByRole('button', { name: 'Today' }));
    fireEvent.click(screen.getByRole('button', { name: 'Apply' }));
    await waitFor(() => expect(mockApi.getUgcCreatorGenrePortfolio).toHaveBeenLastCalledWith(
      'c-multi',
      expect.objectContaining({
        publishedFrom: expect.stringMatching(/T18:30:00.000Z$/),
        publishedTo: expect.stringMatching(/T18:29:59.999Z$/),
      }),
      undefined,
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    ));
    expect(screen.getByRole('button', { name: 'Avg. views' })).toHaveAttribute('aria-pressed', 'true');

    // Collection & Sync tab (via More overflow navigation)
    fireEvent.click(screen.getByRole('button', { name: /More/ }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Collection & Sync' }));
    expect(await screen.findByRole('heading', { name: /Synchronization & collection controls/ })).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Prepare collection' })).toBeInTheDocument();

    // Settings tab (via More overflow navigation)
    fireEvent.click(screen.getByRole('button', { name: /More/ }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Settings' }));
    expect(await screen.findByRole('heading', { name: 'Creator profile settings' })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Organization or brand'), { target: { value: 'New Org' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(mockApi.updateUgcCreator).toHaveBeenCalledWith('c-multi', { displayName: 'Ananya Studio', organizationName: 'New Org', notes: 'Flagship creator' }));
  });

  it('supports adding an Instagram account to an existing creator and saving organization for a new creator', async () => {
    seedDefaultFixtures();
    mockApi.registerUgcInfluencer.mockResolvedValue({
      success: true,
      data: { account: { id: 'ig-new', creatorId: 'c-new', onboardingStage: 'pending_verification' } },
    });
    mockApi.getUgcInfluencerStatus.mockResolvedValue({
      success: true,
      data: { account: { onboardingStage: 'pending_verification', creatorId: 'c-new' }, identity: { verified: false }, operation: { status: 'not_started' }, blockers: [] },
    });
    mockApi.updateUgcCreator.mockResolvedValue({ success: true });

    renderWorkspace('/ugc/admin/influencers');
    await screen.findByText('Ananya Studio');

    // New creator with organizationName
    fireEvent.click(screen.getByRole('button', { name: 'Add influencer' }));
    let dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText('Display name'), { target: { value: 'Neha Sharma' } });
    fireEvent.change(within(dialog).getByLabelText('Organization or brand'), { target: { value: 'PrepHub' } });
    fireEvent.change(within(dialog).getByLabelText(/Instagram username/), { target: { value: 'neha_prep' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Review account' }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Register influencer' }));

    await waitFor(() => {
      expect(mockApi.registerUgcInfluencer).toHaveBeenCalledWith(expect.objectContaining({
        identity: 'neha_prep',
        displayName: 'Neha Sharma',
      }));
      expect(mockApi.updateUgcCreator).toHaveBeenCalledWith('c-new', { organizationName: 'PrepHub' });
    });

    fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }));

    // Existing creator Instagram linking passes creatorId
    mockApi.registerUgcInfluencer.mockClear();
    mockApi.registerUgcInfluencer.mockResolvedValue({
      success: true,
      data: { account: { id: 'ig-linked', creatorId: 'c-ig-only', onboardingStage: 'pending_verification' } },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add influencer' }));
    dialog = screen.getByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Existing creator' }));
    fireEvent.change(within(dialog).getByLabelText('Existing creator'), { target: { value: 'c-ig-only' } });
    fireEvent.change(within(dialog).getByLabelText(/Instagram username/), { target: { value: 'rohan_second' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Review account' }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Register influencer' }));

    await waitFor(() => {
      expect(mockApi.registerUgcInfluencer).toHaveBeenCalledWith(expect.objectContaining({
        identity: 'rohan_second',
        creatorId: 'c-ig-only',
      }));
    });
  });

  it('supports pagination across creators and /ugc/admin/influencers/:creatorId route alias', async () => {
    seedDefaultFixtures();
    const manyCreators = Array.from({ length: 12 }, (_, idx) => ({
      id: `c-${idx + 1}`,
      displayName: `Creator ${String(idx + 1).padStart(2, '0')}`,
      organizationName: '',
      status: 'active',
      accountCount: 0,
      accounts: [],
      updatedAt: new Date(Date.UTC(2026, 11, 12 - idx)).toISOString(),
    }));
    mockApi.listUgcCreators.mockResolvedValue({ success: true, data: { total: 12, page: 1, limit: 100, creators: manyCreators } });
    mockApi.listUgcInfluencers.mockResolvedValue({ success: true, data: { total: 0, influencers: [], summary: { registered: 0, verified: 0, monitored: 0, pendingVerification: 0, pendingInitialCollection: 0 } } });

    renderWorkspace('/ugc/admin/influencers');
    expect(await screen.findByText('Creator 01')).toBeInTheDocument();
    expect(screen.queryByText('Creator 11')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(await screen.findByText('Creator 11')).toBeInTheDocument();
  });

  it('renders 6 KPI cards from backend database aggregates (not paginated records), handles zeros, and filters on click', async () => {
    seedDefaultFixtures();
    mockApi.getUgcAnalyticsOverview.mockResolvedValue({
      success: true,
      data: {
        overview: {
          activeCreators: 95,
          totalRegisteredAccounts: 150,
          instagramAccounts: 110,
          youtubeAccounts: 40,
          verifiedAccounts: 120,
          pendingVerificationAccounts: 30,
          collectedContent: 2400,
          collectedByPlatform: { instagram: 1950, youtube: 450 },
          automaticTracking: { enabled: 85, paused: 10, disabled: 15, eligible: 110 },
        },
      },
    });

    renderWorkspace('/ugc/admin/influencers');
    const summary = await screen.findByRole('region', { name: 'Influencer summary' });
    expect(within(summary).getByText('Registered accounts')).toBeInTheDocument();
    expect(within(summary).getByText('150')).toBeInTheDocument();
    expect(within(summary).getByText('Active across 95 creators')).toBeInTheDocument();

    expect(within(summary).getByText('Instagram accounts')).toBeInTheDocument();
    expect(within(summary).getByText('110')).toBeInTheDocument();
    expect(within(summary).getByText('73% of registered')).toBeInTheDocument();

    expect(within(summary).getByText('YouTube accounts')).toBeInTheDocument();
    expect(within(summary).getByText('40')).toBeInTheDocument();
    expect(within(summary).getByText('27% of registered')).toBeInTheDocument();

    expect(within(summary).getByText('Verified accounts')).toBeInTheDocument();
    expect(within(summary).getByText('120')).toBeInTheDocument();
    expect(within(summary).getByText('30 pending · GuideXpert ID')).toBeInTheDocument();

    expect(within(summary).getByText('Automatic tracking')).toBeInTheDocument();
    expect(within(summary).getByText('85')).toBeInTheDocument();
    expect(within(summary).getByText('10 paused · 15 off')).toBeInTheDocument();

    expect(within(summary).getByText('Total collected content')).toBeInTheDocument();
    expect(within(summary).getByText('2,400')).toBeInTheDocument();
    expect(within(summary).getByText('1,950 IG · 450 YT')).toBeInTheDocument();

    // Clicking Instagram accounts card filters directory to Instagram
    fireEvent.click(within(summary).getByRole('button', { name: /Instagram accounts/ }));
    expect(screen.getByTestId('location-probe')).toHaveTextContent('/ugc/admin/influencers?platform=instagram');

    // Clicking Automatic tracking card applies IG + automatic enabled filter
    fireEvent.click(within(summary).getByRole('button', { name: /Automatic tracking/ }));
    expect(screen.getByTestId('location-probe')).toHaveTextContent('synchronization=enabled');

    // Clicking Registered accounts switches to Accounts view without filters
    fireEvent.click(within(summary).getByRole('button', { name: /Registered accounts/ }));
    expect(screen.getByTestId('location-probe')).toHaveTextContent('/ugc/admin/influencers?view=accounts');
  });

  it('handles zero KPI counts accurately without inventing numbers and refreshes KPIs after mutation', async () => {
    seedDefaultFixtures();
    mockApi.listUgcCreators.mockResolvedValue({ success: true, data: { total: 0, creators: [] } });
    mockApi.listUgcInfluencers.mockResolvedValue({ success: true, data: { total: 0, influencers: [], summary: null } });
    mockApi.getUgcAnalyticsOverview.mockResolvedValue({
      success: true,
      data: {
        overview: {
          activeCreators: 0,
          totalRegisteredAccounts: 0,
          instagramAccounts: 0,
          youtubeAccounts: 0,
          verifiedAccounts: 0,
          pendingVerificationAccounts: 0,
          collectedContent: 0,
          collectedByPlatform: { instagram: 0, youtube: 0 },
          automaticTracking: { enabled: 0, paused: 0, disabled: 0, eligible: 0 },
        },
      },
    });

    renderWorkspace('/ugc/admin/influencers');
    const summary = await screen.findByRole('region', { name: 'Influencer summary' });
    expect(within(summary).getAllByText('0').length).toBe(6);
    expect(within(summary).getAllByText('0% of registered').length).toBe(2);
    expect(within(summary).getByText('0 IG · 0 YT')).toBeInTheDocument();

    // Re-seed with active data and trigger mutation to verify KPI refresh
    cleanup();
    seedDefaultFixtures();
    mockApi.configureUgcInfluencerSchedule.mockResolvedValue({ success: true, data: { message: 'Paused.' } });
    renderWorkspace('/ugc/admin/influencers');
    await screen.findByText('Ananya Studio');
    const beforeCalls = mockApi.getUgcAnalyticsOverview.mock.calls.length;
    fireEvent.click(screen.getByRole('button', { name: 'Account actions for Ananya Studio' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Account operations' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Pause automatic tracking' }));
    await waitFor(() => {
      expect(mockApi.getUgcAnalyticsOverview.mock.calls.length).toBeGreaterThan(beforeCalls);
    });
  });

  it('blocks unauthorized users from loading influencer data', async () => {
    seedDefaultFixtures();
    renderWorkspace('/ugc/admin/influencers', { username: 'other', isSuperAdmin: false, sectionAccess: ['leads'] });
    expect(await screen.findByText('You do not have access to UGC Analytics.')).toBeInTheDocument();
    expect(mockApi.listUgcCreators).not.toHaveBeenCalled();
    expect(mockApi.listUgcInfluencers).not.toHaveBeenCalled();
  });

  it('renders loading, empty, and error states cleanly', async () => {
    mockApi.getUgcStatus.mockResolvedValue({ success: true, data: { enabled: true } });
    mockApi.listUgcCreators.mockResolvedValue({ success: false, message: 'Service unavailable' });
    mockApi.listUgcInfluencers.mockResolvedValue({ success: false, message: 'Service unavailable' });
    mockApi.listUgcAnalyticsCreators.mockResolvedValue({ success: false });
    mockApi.getUgcAnalyticsOverview.mockResolvedValue({ success: false });
    mockApi.getUgcOperationsOverview.mockResolvedValue({ success: false });
    mockApi.getUgcOperationsHistory.mockResolvedValue({ success: false });
    mockApi.getUgcGenreWorkspace.mockResolvedValue({ success: false });

    renderWorkspace('/ugc/admin/influencers');
    expect(await screen.findByRole('alert')).toHaveTextContent('Service unavailable');
  });

  it('supports expandable Filters popover, removable active filter chips, Contextual Inspector Drawer, and filtered empty state', async () => {
    seedDefaultFixtures();
    renderWorkspace('/ugc/admin/influencers');
    await screen.findByText('Ananya Studio');

    // Open Contextual Inspector Drawer from the compact historical chip
    fireEvent.click(screen.getByRole('button', { name: 'Historical collecting' }));
    const drawer = await screen.findByRole('dialog');
    expect(within(drawer).getByText('Collecting historical posts')).toBeInTheDocument();
    expect(within(drawer).getByRole('link', { name: /View collection progress/ })).toBeInTheDocument();
    fireEvent.click(within(drawer).getByRole('button', { name: 'Close inspector' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    // Open Filters popover and apply Verification + Priority filters -> renders active chips
    fireEvent.click(screen.getByRole('button', { name: /Filters/ }));
    const popover = screen.getByRole('region', { name: 'Advanced filters' });
    expect(popover).toBeVisible();
    fireEvent.change(within(popover).getByLabelText('Verification status'), { target: { value: 'failed' } });
    fireEvent.change(within(popover).getByLabelText('Priority filter'), { target: { value: 'high' } });
    fireEvent.click(within(popover).getByRole('button', { name: 'Apply filters' }));

    // Filtered empty state when combination has no match + removable chips
    expect(await screen.findByRole('heading', { name: 'No matching influencers' })).toBeInTheDocument();
    const chipList = screen.getByRole('list', { name: 'Active filters' });
    expect(within(chipList).getByText(/Verification:/)).toBeInTheDocument();
    expect(within(chipList).getByText(/Priority:/)).toBeInTheDocument();

    // Removing Priority chip restores matching record or keeps remaining filter cleanly
    fireEvent.click(screen.getByRole('button', { name: 'Remove Priority filter' }));
    expect(screen.queryByRole('button', { name: 'Remove Priority filter' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Clear all' }));
    expect(await screen.findByText('Ananya Studio')).toBeInTheDocument();
  });

  it('never substitutes Instagram-only summaries when overview database aggregates fail', async () => {
    seedDefaultFixtures();
    mockApi.getUgcAnalyticsOverview.mockResolvedValue({ success: false, message: 'Aggregate timeout' });
    mockApi.listUgcInfluencers.mockResolvedValue({
      success: true,
      data: {
        total: 1,
        summary: { registered: 99, verified: 88, monitored: 77, pendingVerification: 11 },
        influencers: [
          {
            id: 'ig-1',
            creatorId: 'c-multi',
            platform: 'instagram',
            username: 'ananya_ig',
            displayName: 'Ananya Studio',
            identityStatus: 'verified',
            followers: 12500,
            followersAvailable: true,
            collectedContent: 18,
            latestCollectionStatus: 'completed',
            automaticSynchronization: 'enabled',
            priority: 'high',
            tags: ['neet'],
          },
        ],
        collectionAdmission: { eligible: true },
      },
    });

    renderWorkspace('/ugc/admin/influencers');
    const summary = await screen.findByRole('region', { name: 'Influencer summary' });
    expect(within(summary).getAllByText('Unavailable').length).toBe(6);
    expect(within(summary).queryByText('99')).not.toBeInTheDocument();
    expect(within(summary).queryByText('88')).not.toBeInTheDocument();
    expect(within(summary).queryByText('77')).not.toBeInTheDocument();
  });

  it('surfaces incomplete directory coverage explicitly and forwards search queries server-side when truncated', async () => {
    seedDefaultFixtures();
    mockApi.listUgcCreators.mockImplementation(async ({ page = '1' } = {}) => ({
      success: true,
      data: {
        total: 1450,
        page: Number(page),
        limit: 100,
        creators: [
          {
            id: `c-multi-${page}`,
            displayName: `Ananya Studio ${page}`,
            organizationName: 'GuideXpert Media',
            status: 'active',
            accountCount: 1,
            accounts: [
              { id: `ig-${page}`, creatorId: `c-multi-${page}`, platform: 'instagram', handle: `ananya_ig_${page}`, identityStatus: 'verified', status: 'active' },
            ],
          },
        ],
      },
    }));

    renderWorkspace('/ugc/admin/influencers');
    expect(await screen.findByText('Partial directory coverage')).toBeInTheDocument();
    expect(screen.getByText(/10 of 1,450 creators/)).toBeInTheDocument();
    expect(mockApi.listUgcCreators.mock.calls.length).toBe(10);

    mockApi.listUgcCreators.mockClear();
    fireEvent.change(screen.getByLabelText(/Search by name/), { target: { value: 'kiran' } });
    fireEvent.click(screen.getByRole('button', { name: 'Apply' }));

    await waitFor(() => {
      expect(mockApi.listUgcCreators).toHaveBeenCalledWith(expect.objectContaining({ q: 'kiran' }));
    });
  });
});
