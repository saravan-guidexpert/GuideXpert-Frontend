import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'

vi.mock('recharts', () => {
  const Pass = ({ children }) => <div>{children}</div>
  return { ResponsiveContainer: Pass, LineChart: Pass, BarChart: Pass, Line: () => null, Bar: () => null, XAxis: () => null, YAxis: () => null, Tooltip: () => null, Legend: () => null, CartesianGrid: () => null }
})
vi.mock('../../../utils/adminApi', () => ({
  listUgcAnalyticsCreators: vi.fn(),
  getUgcComparison: vi.fn(),
  getUgcGenreDiscovery: vi.fn(),
  postUgcComparisonAi: vi.fn(),
  getUgcComparisonHistory: vi.fn(),
  getUgcComparisonHistoryItem: vi.fn(),
  postUgcComparisonRefresh: vi.fn(),
}))

import {
  getUgcComparison,
  getUgcComparisonHistory,
  getUgcComparisonHistoryItem,
  getUgcGenreDiscovery,
  listUgcAnalyticsCreators,
  postUgcComparisonAi,
  postUgcComparisonRefresh,
} from '../../../utils/adminApi'
import ComparisonPage from './ComparisonPage'

function metric(status, value = null, extra = {}) {
  return { status, value, contributingCount: extra.contributingCount ?? null, ...extra }
}

const account = (platform, id, values) => ({
  id,
  platform,
  handle: { availability: 'present', value: id },
  observedAt: '2026-11-30T16:14:07.038Z',
  metrics: {
    followers: metric(platform === 'instagram' ? 'present' : 'unsupported', platform === 'instagram' ? values.followers : null),
    following: metric(platform === 'instagram' ? 'present' : 'unsupported', platform === 'instagram' ? 3 : null),
    subscribers: metric(platform === 'youtube' ? 'present' : 'unsupported', platform === 'youtube' ? values.subscribers : null),
    providerContentCount: metric('present', 2),
    lifetimeViews: metric(platform === 'youtube' ? 'present' : 'unsupported', platform === 'youtube' ? 100 : null),
    collectedCount: metric('present', 2),
    ownedCount: metric('present', 2),
    collaboratorCount: metric('present', 0),
    likesTotal: metric('present', values.likes, { contributingCount: 2 }),
    likesAverage: metric('present', values.likes),
    likesMedian: metric('present', values.likes),
    commentsTotal: metric('present', 1, { contributingCount: 2 }),
    commentsAverage: metric('present', 1),
    commentsMedian: metric('present', 1),
    viewsTotal: metric(values.views == null ? 'insufficient_data' : 'present', values.views, { contributingCount: values.views == null ? 0 : 1 }),
    viewsAverage: metric(values.views == null ? 'insufficient_data' : 'present', values.views),
    viewsMedian: metric(values.views == null ? 'insufficient_data' : 'present', values.views),
    followerMeanEngagement: metric(platform === 'instagram' ? 'present' : 'unsupported', platform === 'instagram' ? 27.2248 : null),
    followerAggregateEngagement: metric(platform === 'instagram' ? 'present' : 'unsupported', platform === 'instagram' ? 20 : null),
    viewMeanEngagement: metric(values.views == null ? 'insufficient_data' : 'present', values.viewRate ?? null),
    viewAggregateEngagement: metric(values.views == null ? 'insufficient_data' : 'present', values.viewRate ?? null),
    subscriberMeanEngagement: metric('unsupported', null),
    subscriberAggregateEngagement: metric('unsupported', null),
    followerGrowthAbsolute: metric('insufficient_data', null),
    subscriberGrowthAbsolute: metric('insufficient_data', null),
    postsPerDay: metric('insufficient_data', null),
    averageIntervalMs: metric('insufficient_data', null),
  },
  posting: { latestPublishedAt: '2026-06-29T13:18:34.000Z', label: 'observed_sample', weekdayDistribution: [{ weekday: 'Mon', count: 1 }], hourDistribution: [] },
  formats: [],
  coverage: { complete: false, ratio: 0.5 },
})

function report() {
  return {
    success: true,
    data: {
      subjects: [
        { key: 'creator:c1', creator: { id: 'c1', displayName: 'Alpha' }, platform: 'instagram', combinedAudience: null, accounts: [account('instagram', 'alpha', { followers: 645, likes: 170.8 })] },
        { key: 'creator:c2', creator: { id: 'c2', displayName: 'Beta' }, platform: 'youtube', combinedAudience: null, accounts: [account('youtube', 'beta', { subscribers: 30, likes: 196, views: 50830, viewRate: 2.2307 })] },
      ],
      pairs: [
        { metricId: 'likesAverage', definition: { label: 'Average observed likes', formula: 'mean of usable like observations' }, left: { subject: 'creator:c1' }, right: { subject: 'creator:c2' }, comparability: 'limited_comparability', reasons: ['partial_collected_sample'] },
        { metricId: 'followerMeanEngagement', definition: { label: 'Mean follower-based engagement', formula: '(likes + comments) / followers × 100' }, left: { subject: 'creator:c1' }, right: { subject: 'creator:c2' }, comparability: 'unsupported', reasons: ['platform_does_not_define_this_metric'] },
        { metricId: 'viewMeanEngagement', definition: { label: 'Mean view-based engagement', formula: '(likes + comments) / views × 100' }, left: { subject: 'creator:c1' }, right: { subject: 'creator:c2' }, comparability: 'limited_comparability', reasons: ['same_formula_different_platform_definitions'] },
        { metricId: 'viewAggregateEngagement', definition: { label: 'Aggregate view-based engagement', formula: 'sum(likes + comments) / sum(views) × 100' }, left: { subject: 'creator:c1' }, right: { subject: 'creator:c2' }, comparability: 'limited_comparability', reasons: [] },
      ],
      rankings: { overall: { status: 'unsupported', reason: 'No overall influencer ranking is calculated.' }, metrics: [] },
      warnings: [{ code: 'partial_sample', message: 'Collected content is a sample. It is not a lifetime total.' }],
      insights: [{ id: 'likes', source: 'deterministic', statement: 'Beta has a higher average observed like count than Alpha within the selected sample.', metricIds: ['likesAverage'] }],
      genres: { availability: 'unavailable' },
      aiInsights: { available: false, reason: 'This comparison is deterministic and does not call a language model.' },
      sharedContent: { contentIds: [] },
    },
  }
}

function renderPage(path = '/ugc/admin/comparisons') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/ugc/admin/comparisons" element={<ComparisonPage />} />
        <Route path="/ugc/admin/creators/:creatorId" element={<h1>Creator destination</h1>} />
      </Routes>
    </MemoryRouter>
  )
}

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('comparison workspace', () => {
  it('selects creators and accounts without AI calls, then generates AI only on explicit click', async () => {
    listUgcAnalyticsCreators.mockResolvedValue({
      success: true,
      data: {
        creators: [
          { creatorId: 'c1', displayName: 'Alpha', accounts: [{ accountId: 'a1', platform: 'instagram', handle: { availability: 'present', value: 'alpha' }, followers: { availability: 'present', value: 645 }, subscribers: { availability: 'unsupported' }, lastObservedAt: '2026-11-30T16:14:07.038Z' }] },
          { creatorId: 'c2', displayName: 'Beta', accounts: [{ accountId: 'a2', platform: 'youtube', handle: { availability: 'present', value: 'beta' }, followers: { availability: 'unsupported' }, subscribers: { availability: 'present', value: 30 }, lastObservedAt: '2026-11-30T16:14:07.038Z' }] },
          { creatorId: 'c3', displayName: 'Gamma', accounts: [] },
          { creatorId: 'c4', displayName: 'Delta', accounts: [] },
          { creatorId: 'c5', displayName: 'Epsilon', accounts: [] },
          { creatorId: 'c6', displayName: 'Zeta', accounts: [] },
        ],
      },
    })
    getUgcComparison.mockResolvedValue(report())
    getUgcComparisonHistory.mockResolvedValue({ success: true, comparisons: [] })
    getUgcGenreDiscovery.mockResolvedValue({ success: true, data: { influencers: [] } })
    postUgcComparisonAi.mockResolvedValue({
      success: true,
      cached: false,
      mayIncurAiExpenditure: false,
      comparison: {
        id: 'cmp1',
        potentiallyOutdated: false,
        result: {
          executiveSummary: 'Stored metrics differ across the sample.',
          individualAnalyses: [{ subjectKey: 'creator:c1', campaignSuitability: 'Limited by sample size', contentStrengths: ['Sample available'], performanceLimitations: ['Coverage incomplete'] }],
          strategicRecommendations: { shortlist: ['creator:c1'], reasons: ['Evidence-limited'], tradeoffs: ['Small sample'], campaignRoles: ['Exploratory'], suggestedFormats: ['image'] },
          limitations: ['Audience demographics unavailable'],
          evidenceReferences: [{ id: 'metric:creator:c1:followers', kind: 'metric' }],
        },
      },
    })
    getUgcComparisonHistoryItem.mockResolvedValue({
      success: true,
      comparison: {
        id: 'cmp1',
        potentiallyOutdated: false,
        result: {
          executiveSummary: 'Opened from history without AI.',
          individualAnalyses: [],
          strategicRecommendations: { shortlist: [], reasons: [], tradeoffs: [], campaignRoles: [], suggestedFormats: [] },
          limitations: [],
          evidenceReferences: [],
        },
      },
    })

    renderPage()
    expect(await screen.findByRole('heading', { name: 'Compare influencers.' })).toBeInTheDocument()
    expect(postUgcComparisonAi).not.toHaveBeenCalled()
    expect(postUgcComparisonRefresh).not.toHaveBeenCalled()

    fireEvent.click(screen.getAllByRole('button', { name: /Add influencer/ })[0])
    fireEvent.click(await screen.findByRole('button', { name: 'Add Alpha' }))
    fireEvent.click(screen.getByRole('button', { name: 'Expand accounts for Beta' }))
    fireEvent.click(screen.getByRole('button', { name: 'Add youtube beta' }))
    expect((await screen.findAllByText('27.2248%')).length).toBeGreaterThan(0)
    expect(postUgcComparisonAi).not.toHaveBeenCalled()
    expect(getUgcComparison).toHaveBeenCalled()

    fireEvent.change(screen.getByLabelText('Search by name or handle'), { target: { value: 'alpha' } })
    await waitFor(() => expect(listUgcAnalyticsCreators).toHaveBeenCalledWith(expect.objectContaining({ q: 'alpha' }), undefined, expect.any(Object)))
    expect(postUgcComparisonAi).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Close add influencer dialog' }))

    fireEvent.click(screen.getByRole('tab', { name: 'Discovery' }))
    fireEvent.click(screen.getByRole('button', { name: 'Run discovery' }))
    await waitFor(() => expect(getUgcGenreDiscovery).toHaveBeenCalled())
    expect(postUgcComparisonAi).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('tab', { name: 'Compare' }))
    fireEvent.click(screen.getByRole('button', { name: 'Generate AI Comparison' }))
    await waitFor(() => expect(postUgcComparisonAi).toHaveBeenCalledTimes(1))
    expect(await screen.findByText(/Stored metrics differ across the sample/)).toBeInTheDocument()
    expect(postUgcComparisonRefresh).not.toHaveBeenCalled()
  })

  it('opens saved history without posting AI and keeps filters in the URL on error', async () => {
    listUgcAnalyticsCreators.mockResolvedValue({ success: true, data: { creators: [] } })
    getUgcComparison.mockResolvedValue({ success: false, message: 'The comparison query is not valid.' })
    getUgcComparisonHistory.mockResolvedValue({
      success: true,
      comparisons: [{
        id: 'hist1',
        subjects: [{ type: 'account', id: 'a1' }, { type: 'account', id: 'a2' }],
        objective: 'educational_campaigns',
        generatedAt: '2026-12-03T10:00:00.000Z',
        status: 'completed',
        potentiallyOutdated: false,
      }],
    })
    getUgcComparisonHistoryItem.mockResolvedValue({
      success: true,
      comparison: {
        id: 'hist1',
        potentiallyOutdated: true,
        result: {
          executiveSummary: 'History only.',
          individualAnalyses: [],
          strategicRecommendations: { shortlist: [], reasons: [], tradeoffs: [], campaignRoles: [], suggestedFormats: [] },
          limitations: ['outdated'],
          evidenceReferences: [],
        },
      },
    })

    renderPage('/ugc/admin/comparisons?subjects=creator:c1,creator:c2&ownership=owned')
    expect(await screen.findByRole('alert')).toHaveTextContent('The comparison query is not valid.')
    fireEvent.click(screen.getByRole('button', { name: 'Filters' }))
    expect(screen.getByLabelText('Ownership').value).toBe('owned')
    expect(postUgcComparisonAi).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: 'Saved reports' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Open saved report' }))
    await waitFor(() => expect(getUgcComparisonHistoryItem).toHaveBeenCalledWith('hist1'))
    expect(await screen.findByText('History only.')).toBeInTheDocument()
    expect(postUgcComparisonAi).not.toHaveBeenCalled()
    expect(postUgcComparisonRefresh).not.toHaveBeenCalled()
  })
})
