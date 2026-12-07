import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'

vi.mock('recharts', () => {
  const Pass = ({ children }) => <div>{children}</div>
  return {
    ResponsiveContainer: Pass,
    LineChart: Pass,
    BarChart: Pass,
    Line: () => null,
    Bar: () => null,
    XAxis: () => null,
    YAxis: () => null,
    Tooltip: () => null,
    Legend: () => null,
    CartesianGrid: () => null,
  }
})

vi.mock('../../../utils/adminApi', () => ({
  getUgcAnalyticsOverview: vi.fn(),
  listUgcAnalyticsCreators: vi.fn(),
  getUgcAnalyticsCreator: vi.fn(),
  getUgcAnalyticsAccount: vi.fn(),
  listUgcAnalyticsContent: vi.fn(),
  getUgcAnalyticsContent: vi.fn(),
  getUgcAccountChanges: vi.fn(async () => ({ success: false, status: 404, message: 'Not found' })),
  getUgcContentPerformance: vi.fn(async () => ({ success: false, status: 404, message: 'Not found' })),
  listUgcContentLibrary: vi.fn(async () => ({ success: true, data: { content: { items: [] } } })),
  getUgcCreator: vi.fn(async () => ({ success: false })),
  listUgcInfluencers: vi.fn(async () => ({ success: true, data: { influencers: [] } })),
  getUgcOperationsOverview: vi.fn(async () => ({ success: true, data: { accounts: [] } })),
  getUgcOperationsHistory: vi.fn(async () => ({ success: true, data: { history: [] } })),
  getUgcGenreQueue: vi.fn(async () => ({ success: true, data: { items: [] } })),
  postUgcGenreReview: vi.fn(async () => ({ success: true })),
  updateUgcCreator: vi.fn(async () => ({ success: true })),
  archiveUgcCreator: vi.fn(async () => ({ success: true })),
  restoreUgcCreator: vi.fn(async () => ({ success: true })),
  createUgcCreator: vi.fn(async () => ({ success: true })),
  createUgcCreatorAccount: vi.fn(async () => ({ success: true })),
  updateUgcCreatorAccount: vi.fn(async () => ({ success: true })),
  archiveUgcCreatorAccount: vi.fn(async () => ({ success: true })),
  restoreUgcCreatorAccount: vi.fn(async () => ({ success: true })),
  listUgcCreators: vi.fn(async () => ({ success: true, data: { creators: [] } })),
  updateUgcInfluencer: vi.fn(async () => ({ success: true })),
  archiveUgcInfluencer: vi.fn(async () => ({ success: true })),
  configureUgcInfluencerSchedule: vi.fn(async () => ({ success: true })),
  requestUgcInfluencerCollection: vi.fn(async () => ({ success: true })),
  requestUgcInfluencerVerification: vi.fn(async () => ({ success: true })),
  postUgcOperation: vi.fn(async () => ({ success: true })),
  registerUgcInfluencer: vi.fn(async () => ({ success: true })),
  getUgcInfluencerStatus: vi.fn(async () => ({ success: true, data: {} })),
  setUgcInfluencerCollectionMode: vi.fn(async () => ({ success: true })),
  getUgcHistoricalCollection: vi.fn(async () => ({ success: true, data: {} })),
  prepareUgcHistoricalCollection: vi.fn(async () => ({ success: true })),
  approveUgcHistoricalCollection: vi.fn(async () => ({ success: true })),
  cancelUgcHistoricalCollection: vi.fn(async () => ({ success: true })),
}))

import {
  getUgcAnalyticsAccount,
  getUgcAnalyticsContent,
  getUgcAnalyticsCreator,
  getUgcAnalyticsOverview,
  listUgcAnalyticsContent,
  listUgcAnalyticsCreators,
} from '../../../utils/adminApi'
import UgcOverviewPage from './OverviewPage'
import UgcCreatorAnalyticsPage from './CreatorPage'
import UgcContentAnalyticsPage from './ContentPage'

function metric(availability, value = null) {
  return { value, availability }
}

function report() {
  return {
    accountOverview: {
      creator: { id: 'c1', displayName: 'Example Creator' },
      account: { id: 'a1', platform: 'instagram', profileUrl: 'https://www.instagram.com/example/', identityStatus: 'verified' },
      profile: { displayName: metric('present', 'Example'), handle: metric('present', 'example'), biography: metric('present', 'astrophile....'), description: metric('unsupported') },
      providerReported: { followers: metric('present', 645), following: metric('present', 397), subscribers: metric('unsupported'), contentCount: metric('present', 10), totalViews: metric('unsupported') },
      collected: { tracked: 5, owned: 4, collaboratorAssociated: 1 },
      observation: { latestObservedAt: '2026-11-30T16:14:07.038Z', accountObservedAt: '2026-11-30T16:13:51.872Z' },
    },
    performance: {
      likes: { sum: 854, average: 170.8, contributingCount: 5 },
      comments: { sum: 24, average: 4.8, contributingCount: 5 },
      views: { sum: 14879, average: 14879, contributingCount: 1 },
      topPerforming: { items: [{ platformContentId: 'reel-a', likes: metric('present', 432) }] },
    },
    engagement: {
      followerBased: { status: 'present', meanOfIndividualRates: { status: 'present', value: 27.224806201550386 }, aggregateRatio: { status: 'present', value: 136.12, numerator: 878, denominator: 645 } },
      viewBased: { status: 'present', meanOfIndividualRates: { status: 'present', value: 2.97 }, aggregateRatio: { status: 'present', value: 2.97, numerator: 442, denominator: 14879 } },
      denominatorAlignment: { aligned: false },
    },
    growth: { account: { followers: { status: 'insufficient_data', observations: 1, series: [{ observedAt: '2026-11-30T16:13:51.872Z', value: 645 }] }, subscribers: { observations: 0, series: [] } } },
    posting: { label: 'observed_sample', latestPublishedAt: '2026-07-14T13:46:31.000Z', weekdayDistribution: [{ weekday: 'Mon', count: 2 }], hourDistribution: [{ hour: 15, count: 1 }] },
    formats: { shortsClassification: { availability: 'unsupported' }, items: [{ format: 'carousel', count: 4, percentage: 80, likes: { average: 105.5 }, views: { average: null } }, { format: 'reel', count: 1, percentage: 20, likes: { average: 432 }, views: { average: 14879 } }] },
    content: { items: [] },
    dataQuality: {
      partialCollection: true,
      truncated: false,
      metrics: { views: { present: 1, zero: 0, missing: 4, hidden: 0, unsupported: 0 } },
      historicalSufficiency: { followers: 'insufficient_data', subscribers: 'insufficient_data' },
      ownershipLimitation: 'A different owner id is evidence of an ownership difference. It is not proof of an official collaboration.',
    },
  }
}

function renderAt(path, element) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/ugc/admin" element={element} />
        <Route path="/ugc/admin/creators/:creatorId" element={element} />
        <Route path="/ugc/admin/content/:contentId" element={element} />
      </Routes>
    </MemoryRouter>
  )
}

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('UGC analytics dashboard', () => {
  it('renders the creator directory and opens a creator', async () => {
    getUgcAnalyticsOverview.mockResolvedValue({
      success: true,
      data: { overview: { activeCreators: 1, instagramAccounts: 1, youtubeAccounts: 1, verifiedAccounts: 2, collectedContent: 10, latestObservedAt: '2026-11-30T16:14:07.038Z', audience: { note: 'Followers and subscribers stay on each platform account.' }, coverage: { note: 'Collected content is distinct.', complete: false } } },
    })
    listUgcAnalyticsCreators.mockResolvedValue({
      success: true,
      data: { creators: [{ creatorId: 'c1', displayName: 'Example Creator', accounts: [{ accountId: 'a1', platform: 'instagram', handle: metric('present', 'example'), followers: metric('present', 645), subscribers: metric('unsupported'), collected: 5, providerReportedContentCount: metric('present', 10), averageEngagement: { value: 27.22, label: 'Mean of item follower-based rates' }, lastObservedAt: '2026-11-30T16:14:07.038Z' }] }] },
    })
    renderAt('/ugc/admin', <UgcOverviewPage />)
    expect(await screen.findByText('Example Creator')).toBeInTheDocument()
    expect(screen.getByText(/645 followers/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'View analytics' })).toHaveAttribute('href', '/ugc/admin/creators/c1')
    expect(screen.getByText(/Showing collected content, not complete account history/)).toBeInTheDocument()
  })

  it('shows account KPIs, missing metrics, filters, and content pagination', async () => {
    getUgcAnalyticsCreator.mockResolvedValue({ success: true, data: { creatorOverview: { creator: { displayName: 'Example Creator' }, accounts: [report()] } } })
    listUgcAnalyticsContent.mockResolvedValue({
      success: true,
      data: { content: { page: 1, pageSize: 10, total: 2, items: [{ contentId: 'post-1', platformContentId: 'post-1', platform: 'instagram', format: 'carousel', title: metric('unsupported'), caption: metric('present', 'A caption'), permalink: metric('missing'), publishedAt: '2026-07-14T13:46:31.000Z', durationSeconds: metric('missing'), likes: metric('present', 89), comments: metric('present', 2), views: metric('missing'), plays: metric('unsupported'), relationship: 'owned', observedAt: '2026-11-30T16:14:07.038Z' }] } },
    })
    renderAt('/ugc/admin/creators/c1', <UgcCreatorAnalyticsPage />)
    expect(await screen.findByText('645')).toBeInTheDocument()
    expect(screen.getAllByText(/Mean of individual rates/).length).toBeGreaterThan(0)
    expect(screen.getByText('27.22%')).toBeInTheDocument()
    expect(screen.getByText(/Views available for 1 of 5 collected items/)).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Ownership'), { target: { value: 'owned' } })
    expect(await screen.findByText('645')).toBeInTheDocument()
    expect(getUgcAnalyticsCreator).toHaveBeenLastCalledWith('c1', expect.objectContaining({ ownership: 'owned' }))
    fireEvent.click(screen.getByRole('button', { name: 'Content Performance' }))
    expect((await screen.findAllByText('Unavailable')).length).toBeGreaterThan(0)
    expect(screen.getAllByText('A caption').length).toBeGreaterThan(0)
    expect(screen.getByRole('region', { name: 'Collected posts' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(listUgcAnalyticsContent).toHaveBeenLastCalledWith('a1', expect.objectContaining({ page: '2' }))
  })

  it('shows insufficient history and an error state', async () => {
    getUgcAnalyticsContent.mockResolvedValueOnce({
      success: true,
      data: {
        content: { platform: 'instagram', format: 'carousel', platformContentId: 'post-1', title: metric('unsupported'), caption: metric('present', 'Caption'), description: metric('unsupported'), permalink: metric('missing'), publishedAt: '2026-07-14T13:46:31.000Z', observedAt: '2026-11-30T16:14:07.038Z', relationship: 'owned', relationshipEvidence: 'owner_id_matches_tracked_account', likes: metric('present', 89), comments: metric('present', 2), views: metric('missing'), plays: metric('unsupported') },
        account: { id: 'a1' },
        history: { likes: [{ observedAt: '2026-11-30T16:14:07.038Z', value: 89, availability: 'present' }], comments: [], views: [] },
        engagement: { viewBased: { status: 'insufficient_data', meanOfIndividualRates: null } },
        dataQuality: { historicalSufficiency: 'insufficient_data', ownershipLimitation: 'A different owner id is evidence of an ownership difference. It is not proof of an official collaboration.' },
      },
    })
    renderAt('/ugc/admin/content/post-1', <UgcContentAnalyticsPage />)
    expect(await screen.findByText(/Historical growth requires additional observations/)).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Content intelligence', level: 2 })).toBeInTheDocument()
    expect(screen.queryByRole('img', { name: /across \d+ stored observations/ })).not.toBeInTheDocument()
    cleanup()
    getUgcAnalyticsAccount.mockResolvedValue({ success: false, message: 'Analytics failed' })
    const { default: AccountPage } = await import('./AccountPage.jsx')
    render(
      <MemoryRouter initialEntries={['/ugc-admin/accounts/missing']}>
        <Routes><Route path="/ugc-admin/accounts/:accountId" element={<AccountPage />} /></Routes>
      </MemoryRouter>
    )
    expect(await screen.findByRole('alert')).toHaveTextContent('Analytics failed')
  })

  it('shows an empty directory', async () => {
    getUgcAnalyticsOverview.mockResolvedValue({
      success: true,
      data: { overview: { activeCreators: 0, instagramAccounts: 0, youtubeAccounts: 0, verifiedAccounts: 0, collectedContent: 0, latestObservedAt: null, audience: { note: 'Followers and subscribers stay on each platform account.' }, coverage: { note: 'Collected content is distinct.', complete: true } } },
    })
    listUgcAnalyticsCreators.mockResolvedValue({ success: true, data: { creators: [] } })
    renderAt('/ugc/admin', <UgcOverviewPage />)
    expect(await screen.findByText(/No tracked creators match this search/)).toBeInTheDocument()
  })
})
