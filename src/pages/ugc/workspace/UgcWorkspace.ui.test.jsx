import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { AuthContext } from '../../../contexts/AuthContext'

vi.mock('recharts', () => {
  const Pass = ({ children }) => <div>{children}</div>
  return { ResponsiveContainer: Pass, LineChart: Pass, BarChart: Pass, Line: () => null, Bar: () => null, XAxis: () => null, YAxis: () => null, Tooltip: () => null, Legend: () => null, CartesianGrid: () => null }
})

vi.mock('../../../utils/adminApi', () => ({
  getUgcStatus: vi.fn(),
  getUgcAnalyticsOverview: vi.fn(),
  getUgcYouTubeOverview: vi.fn(async () => ({ success: false })),
  listUgcAnalyticsCreators: vi.fn(),
  getUgcAnalyticsAccount: vi.fn(),
  getUgcComparison: vi.fn(),
  postUgcComparisonAi: vi.fn(),
  getUgcComparisonHistory: vi.fn(async () => ({ success: true, comparisons: [] })),
  getUgcComparisonHistoryItem: vi.fn(),
  postUgcComparisonRefresh: vi.fn(),
  getUgcGenreWorkspace: vi.fn(),
  getUgcGenreQueue: vi.fn(),
  getUgcGenreDiscovery: vi.fn(),
  listUgcContentLibrary: vi.fn(),
  listUgcContentStudio: vi.fn(),
  listUgcCreators: vi.fn(async () => ({ success: true, data: { creators: [] } })),
  getUgcOperationsOverview: vi.fn(),
  getUgcOperationsHistory: vi.fn(),
  getUgcProviderReadiness: vi.fn(),
}))
vi.mock('../../../utils/api', () => ({
  sendOtp: vi.fn(),
  verifyOtp: vi.fn(),
}))
vi.mock('../../crm-app/RippleGrid', () => ({ default: () => null }))

import { getUgcAnalyticsAccount, getUgcAnalyticsOverview, getUgcComparison, getUgcGenreQueue, getUgcGenreWorkspace, getUgcOperationsHistory, getUgcOperationsOverview, getUgcStatus, listUgcAnalyticsCreators, listUgcContentStudio } from '../../../utils/adminApi'
import ComparisonPage from '../analytics/ComparisonPage'
import GenreWorkspace from '../analytics/GenreWorkspace'
import UgcWorkspaceLayout from './UgcWorkspaceLayout'
import UgcLoginPage from './UgcLoginPage'
import UgcLegacyRedirect from './UgcLegacyRedirect'
import PlatformPage from './PlatformPage'
import ContentLibraryPage from './ContentLibraryPage'
import PendingPages from './PendingPages'
import { SyncCenterPage } from './OperationsPages'

const enabled = {
  success: true,
  status: 200,
  data: { enabled: true, mode: 'metadata-only', classificationAvailable: false, liveSyncAvailable: false },
}

function metric(availability, value = null) {
  return { value, availability }
}

function renderWorkspace(path, page) {
  return render(
    <AuthContext.Provider value={{ user: { name: 'Preview', isSuperAdmin: false, sectionAccess: ['ugc'] }, isAuthenticated: true, logout: vi.fn() }}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/ugc/admin" element={<UgcWorkspaceLayout />}>
            <Route path="instagram" element={<PlatformPage platform="instagram" />} />
            <Route path="youtube" element={<PlatformPage platform="youtube" />} />
            <Route path="content" element={<ContentLibraryPage />} />
            <Route path="genres" element={<GenreWorkspace />} />
            <Route path="comparisons" element={<ComparisonPage />} />
            <Route path="sync" element={<SyncCenterPage />} />
            <Route path="*" element={<PendingPages page="missing" />} />
          </Route>
          {page}
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>
  )
}

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
  localStorage.clear()
})

describe('UGC workspace shell', () => {
  it('keeps a signed-in visitor on the requested UGC page', async () => {
    const login = vi.fn(async () => ({ success: true }))
    render(
      <AuthContext.Provider value={{ user: null, isAuthenticated: false, login, loginWithPhone: vi.fn() }}>
        <MemoryRouter initialEntries={['/ugc/admin/login?next=/ugc/admin/content']}>
          <Routes>
            <Route path="/ugc/admin/login" element={<UgcLoginPage />} />
            <Route path="/ugc/admin/content" element={<h1>Content destination</h1>} />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    )
    expect(screen.getByRole('heading', { name: 'Welcome back' })).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Email or username'), { target: { value: 'ada' } })
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'secret' } })
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(await screen.findByRole('heading', { name: 'Content destination' })).toBeInTheDocument()
    expect(login).toHaveBeenCalledWith('ada', 'secret')
    expect(screen.queryByText(/admin123/)).not.toBeInTheDocument()
  })

  it('redirects a legacy creator link and keeps the query', async () => {
    render(
      <MemoryRouter initialEntries={['/ugc-admin/creators/c1?ownership=owned']}>
        <Routes>
          <Route path="/ugc-admin/*" element={<UgcLegacyRedirect />} />
          <Route path="/ugc/admin/creators/:creatorId" element={<h1>Creator destination</h1>} />
        </Routes>
      </MemoryRouter>
    )
    expect(await screen.findByRole('heading', { name: 'Creator destination' })).toBeInTheDocument()
  })

  it('opens the mobile navigation drawer', async () => {
    getUgcStatus.mockResolvedValue(enabled)
    getUgcGenreWorkspace.mockResolvedValue({ success: false, status: 404, message: 'This API process does not expose genre intelligence.' })
    getUgcGenreQueue.mockResolvedValue({ success: false, status: 404, message: 'Queue unavailable' })
    renderWorkspace('/ugc/admin/genres')
    fireEvent.click(await screen.findByRole('button', { name: 'Open navigation' }))
    expect(screen.getAllByRole('link', { name: 'Instagram' }).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/No stored genre classification is available/).length).toBeGreaterThan(0)
  })

  it('toggles dark mode on the workspace shell', async () => {
    getUgcStatus.mockResolvedValue(enabled)
    getUgcGenreWorkspace.mockResolvedValue({ success: false, status: 404, message: 'This API process does not expose genre intelligence.' })
    getUgcGenreQueue.mockResolvedValue({ success: false, status: 404, message: 'Queue unavailable' })
    window.matchMedia = vi.fn().mockImplementation(() => ({
      matches: true,
      media: '(prefers-reduced-motion: reduce)',
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }))
    renderWorkspace('/ugc/admin/genres')
    fireEvent.click(await screen.findByRole('button', { name: 'Switch to dark mode' }))
    const shell = document.querySelector('.ugc-shell')
    expect(shell).toHaveAttribute('data-theme', 'dark')
    expect(localStorage.getItem('gx-crm-theme')).toBe('dark')
    fireEvent.click(screen.getByRole('button', { name: 'Switch to light mode' }))
    expect(shell).toHaveAttribute('data-theme', 'light')
  })

  it('shows Instagram metrics from the account report and an empty YouTube directory', async () => {
    getUgcStatus.mockResolvedValue(enabled)
    listUgcAnalyticsCreators.mockResolvedValue({
      success: true,
      data: { creators: [{ creatorId: 'c1', displayName: 'Example', accounts: [{ accountId: 'a1', platform: 'instagram', handle: metric('present', 'example'), followers: metric('present', 645), subscribers: metric('unsupported'), collected: 5, providerReportedContentCount: metric('present', 10), averageEngagement: { value: 27.22 } }] }] },
    })
    getUgcAnalyticsAccount.mockResolvedValue({
      success: true,
      data: {
        accountOverview: {
          account: { id: 'a1', platform: 'instagram', profileUrl: 'https://www.instagram.com/example/', identityStatus: 'verified' },
          profile: { handle: metric('present', 'example'), biography: metric('present', 'bio'), description: metric('unsupported') },
          providerReported: { followers: metric('present', 645), following: metric('present', 397), subscribers: metric('unsupported'), contentCount: metric('present', 10), totalViews: metric('unsupported') },
          collected: { tracked: 5, owned: 4, collaboratorAssociated: 1 },
          observation: { latestObservedAt: '2026-11-30T16:14:07.038Z' },
        },
        performance: { likes: { sum: 854, average: 170.8 }, comments: { sum: 24, average: 4.8 }, views: { sum: 14879, average: 14879, contributingCount: 1 }, topPerforming: { items: [] }, durationSeconds: { average: null } },
        engagement: { followerBased: { status: 'present', meanOfIndividualRates: { status: 'present', value: 27.22 }, aggregateRatio: { status: 'present', value: 136.12, numerator: 878, denominator: 645 } }, viewBased: { status: 'insufficient_data' }, denominatorAlignment: { aligned: false } },
        growth: { account: { followers: { observations: 1, series: [] }, subscribers: { observations: 0, series: [] } } },
        posting: { label: 'observed_sample', latestPublishedAt: null, weekdayDistribution: [], hourDistribution: [] },
        formats: { shortsClassification: { availability: 'unsupported' }, items: [{ format: 'reel', count: 1, percentage: 20, likes: {}, views: {} }, { format: 'carousel', count: 4, percentage: 80, likes: {}, views: {} }] },
        dataQuality: { partialCollection: true, metrics: { views: { present: 1, zero: 0, missing: 4, hidden: 0, unsupported: 0 } }, historicalSufficiency: { followers: 'insufficient_data' }, ownershipLimitation: 'A different owner id is evidence of an ownership difference.' },
      },
    })
    renderWorkspace('/ugc/admin/instagram')
    expect(await screen.findByText('645')).toBeInTheDocument()
    expect(screen.getAllByText('27.22%').length).toBeGreaterThan(0)
    cleanup()
    listUgcAnalyticsCreators.mockResolvedValue({ success: true, data: { creators: [] } })
    renderWorkspace('/ugc/admin/youtube')
    expect(await screen.findByText(/No youtube accounts match this search/)).toBeInTheDocument()
  })

  it('shows an unavailable state, not a link, when a post has no stored permalink', async () => {
    getUgcStatus.mockResolvedValue(enabled)
    listUgcContentStudio.mockResolvedValue({
      success: true,
      data: {
        truncated: false,
        content: { page: 1, pageSize: 10, total: 1, items: [{ contentId: 'post-2', platformContentId: 'post-2', platform: 'instagram', creator: { displayName: 'Example' }, format: 'reel', title: metric('missing'), caption: metric('present', 'No link yet'), permalink: { value: null, availability: 'missing' }, publishedAt: '2026-06-29T13:18:00.000Z', durationSeconds: metric('missing'), likes: metric('present', 4), comments: metric('present', 1), views: metric('present', 9), plays: metric('unsupported'), relationship: 'owned', observedAt: '2026-11-30T16:14:07.038Z' }] },
      },
    })
    getUgcAnalyticsOverview.mockResolvedValue({ success: true, data: { overview: { activeCreators: 1, instagramAccounts: 1, youtubeAccounts: 0, collectedContent: 1, latestObservedAt: '2026-11-30T16:14:07.038Z', audience: { note: 'Followers and subscribers stay separate.' } } } })
    renderWorkspace('/ugc/admin/content')
    expect((await screen.findAllByText('No link yet')).length).toBeGreaterThan(0)
    fireEvent.click(screen.getByRole('button', { name: /Inspect No link yet/ }))
    expect(screen.queryByRole('link', { name: /opens in a new tab/ })).toBeNull()
    expect(screen.getAllByText('Original link unavailable').length).toBeGreaterThan(0)
  })

  it('renders the content library and unavailable comparison and sync states', async () => {
    getUgcStatus.mockResolvedValue(enabled)
    listUgcContentStudio.mockResolvedValue({
      success: true,
      data: {
        truncated: false,
        content: { page: 1, pageSize: 10, total: 1, items: [{ contentId: 'post-1', platformContentId: 'post-1', platform: 'instagram', creator: { displayName: 'Example' }, format: 'reel', title: metric('missing'), caption: metric('present', 'Besties'), permalink: metric('present', 'https://www.instagram.com/reel/DaxoX5GIIer/'), publishedAt: '2026-06-29T13:18:00.000Z', durationSeconds: metric('missing'), likes: metric('present', 432), comments: metric('present', 10), views: metric('present', 14879), plays: metric('unsupported'), relationship: 'collaborator', observedAt: '2026-11-30T16:14:07.038Z', engagement: { followerBased: { meanOfIndividualRates: { status: 'present', value: 68.5 } } } }] },
      },
    })
    getUgcAnalyticsOverview.mockResolvedValue({ success: true, data: { overview: { activeCreators: 2, instagramAccounts: 1, youtubeAccounts: 1, collectedContent: 10, latestObservedAt: '2026-11-30T16:14:07.038Z', audience: { note: 'Followers and subscribers stay separate.' } } } })
    renderWorkspace('/ugc/admin/content')
    expect((await screen.findAllByText('Besties')).length).toBeGreaterThan(0)
    fireEvent.click(screen.getByRole('button', { name: /Inspect Besties/ }))
    expect(screen.getAllByText('68.50%').length).toBeGreaterThan(0)
    const originals = screen.getAllByRole('link', { name: /Watch reel, opens in a new tab/ })
    expect(originals.length).toBeGreaterThan(0)
    for (const link of originals) {
      expect(link.getAttribute('href')).toBe('https://www.instagram.com/reel/DaxoX5GIIer/')
      expect(link.getAttribute('target')).toBe('_blank')
      expect(link.getAttribute('rel')).toBe('noopener noreferrer')
    }
    cleanup()
    listUgcAnalyticsCreators.mockResolvedValue({ success: true, data: { creators: [] } })
    getUgcComparison.mockResolvedValue({ success: true, data: { subjects: [], pairs: [], insights: [], warnings: [], rankings: { overall: { status: 'unsupported', reason: 'No overall influencer ranking is calculated.' } }, genres: { availability: 'unavailable' }, aiInsights: { available: false, reason: 'unavailable' }, sharedContent: { contentIds: [] } } })
    renderWorkspace('/ugc/admin/comparisons')
    expect(await screen.findByRole('heading', { name: /^Compare influencers\.?$/ })).toBeInTheDocument()
    cleanup()
    getUgcOperationsOverview.mockResolvedValue({ success: true, data: { totals: { trackedAccounts: 0, awaitingVerification: 0, analyticsAvailable: 0, synchronizationRows: 0 }, accounts: [], historyNote: 'No operational synchronization history is stored.' } })
    getUgcOperationsHistory.mockResolvedValue({ success: true, data: { history: [] } })
    renderWorkspace('/ugc/admin/sync')
    expect(await screen.findByText(/The operations response did not include an execution status/)).toBeInTheDocument()
    expect(screen.queryByText(/Account synchronization history is not exposed here/)).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /sync now/i })).not.toBeInTheDocument()
  })
})
