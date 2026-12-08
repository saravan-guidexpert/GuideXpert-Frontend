import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import YouTubeDashboard from './YouTubeDashboard'

function metric(availability, value = null) {
  return { value, availability }
}

function video(id, title, likes, views, comments, duration, publishedAt = '2026-11-30T13:23:00.000Z') {
  return {
    contentId: `content-${id}`,
    platformContentId: id,
    format: 'video',
    title: title ? metric('present', title) : metric('missing'),
    caption: metric('unsupported'),
    publishedAt,
    durationSeconds: duration == null ? metric('missing') : metric('present', duration),
    likes: metric('present', likes),
    comments: comments === 0 ? metric('zero', 0) : metric('present', comments),
    views: views == null ? metric('missing') : metric('present', views),
    relationship: 'owned',
  }
}

const week = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((weekday) => ({
  weekday,
  count: weekday === 'Mon' || weekday === 'Fri' ? 5 : 0,
}))

const hours = Array.from({ length: 24 }, (_, hour) => ({
  hour,
  count: hour === 15 || hour === 16 ? 1 : hour === 18 ? 2 : 0,
}))

function report(overrides = {}) {
  return {
    accountOverview: {
      creator: { id: 'creator-1', displayName: 'Validation creator' },
      account: { id: 'acct-yt', platform: 'youtube', identityStatus: 'pending_verification', profileUrl: 'https://www.youtube.com/@adityamusic' },
      profile: {
        displayName: metric('present', 'Aditya Music'),
        handle: metric('present', '@adityamusic'),
        description: metric('present', 'Channel description'),
      },
      providerReported: {
        subscribers: metric('present', 37100000),
        totalViews: metric('present', 41486344812),
        contentCount: metric('present', 34005),
      },
      collected: { tracked: 5, owned: 5, collaboratorAssociated: 0 },
      observation: { latestObservedAt: '2026-11-30T15:55:00.000Z', accountObservedAt: '2026-11-30T15:55:00.000Z' },
    },
    performance: {
      likes: { sum: 980, average: 196, contributingCount: 5 },
      comments: { sum: 5, average: 1, contributingCount: 5 },
      views: { sum: 50830, average: 10166, contributingCount: 5 },
      durationSeconds: { average: 83.6, contributingCount: 5 },
      topPerforming: {
        sort: 'likes',
        rankedCount: 2,
        excludedCount: 0,
        items: [
          video('nSU3ez_wD-g', 'A very long midnight session title that should stay available in full even when the row only shows two lines', 335, 21915, 1, 48),
          video('yYE-2GsehjQ', '', 172, null, 3, null),
        ],
      },
    },
    engagement: {
      viewBased: {
        status: 'present',
        contributingCount: 5,
        meanOfIndividualRates: { status: 'present', value: 2.23, contributingCount: 5 },
        aggregateRatio: { status: 'present', value: 1.94, numerator: 985, denominator: 50830 },
      },
      subscriberBased: {
        status: 'present',
        contributingCount: 5,
        meanOfIndividualRates: { status: 'present', value: 0.000531, contributingCount: 5 },
        aggregateRatio: { status: 'present', value: 0.002655, numerator: 985, denominator: 37100000 },
      },
      denominatorAlignment: { aligned: false },
      formulas: {
        viewBased: '(likes + comments) / views × 100',
        subscriberBased: '(likes + comments) / subscribers × 100',
      },
    },
    growth: { account: { subscribers: { status: 'insufficient_data', observations: 1, series: [] } } },
    posting: {
      label: 'observed_sample',
      timezone: 'Asia/Kolkata',
      latestPublishedAt: '2026-11-30T13:23:00.000Z',
      countInRange: 5,
      weekdayDistribution: week,
      hourDistribution: hours,
    },
    formats: {
      shortsClassification: { availability: 'unsupported', classifiedAsShort: 0 },
      genre: null,
      items: [{ format: 'video', count: 5, percentage: 100, likes: { average: 196 }, views: { average: 10166 } }],
    },
    dataQuality: {
      partialCollection: true,
      metrics: { views: { present: 5, zero: 0, missing: 0, hidden: 0, unsupported: 0 } },
      ownershipLimitation: 'A different owner id is evidence of an ownership difference. It is not proof of an official collaboration.',
    },
    ...overrides,
  }
}

function row(accountId, creator, handle, name) {
  return {
    creator: { displayName: creator },
    account: {
      accountId,
      handle: metric('present', handle),
      displayName: metric('present', name),
      subscribers: metric('present', 37100000),
      collected: 5,
    },
  }
}

function renderDashboard(props = {}) {
  const onSelect = vi.fn()
  const onSort = vi.fn()
  const onRetry = vi.fn()
  const view = render(
    <MemoryRouter>
      <YouTubeDashboard
        loading={false}
        error=""
        reportError=""
        rows={[row('acct-yt', 'Validation creator', '@adityamusic', 'Aditya Music')]}
        directory={{ page: 1, pageSize: 10, total: 1 }}
        selected={row('acct-yt', 'Validation creator', '@adityamusic', 'Aditya Music')}
        report={report()}
        timezone="Asia/Kolkata"
        search="ownership=owned"
        sort="likes"
        scoped={false}
        onSelect={onSelect}
        onSort={onSort}
        onPage={vi.fn()}
        onRetry={onRetry}
        {...props}
      />
    </MemoryRouter>
  )
  return { ...view, onSelect, onSort, onRetry }
}

afterEach(cleanup)

describe('YouTube analytics dashboard', () => {
  it('presents the channel, compact audience figures, and separate engagement rates', () => {
    renderDashboard()
    expect(screen.getByRole('heading', { name: 'YouTube analytics' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Aditya Music' })).toBeInTheDocument()
    expect(screen.getByText('Creator · Validation creator')).toBeInTheDocument()
    expect(screen.getAllByText('@adityamusic').length).toBeGreaterThan(0)
    expect(within(screen.getByRole('region', { name: 'Selected channel spotlight' })).getByTitle('37,100,000')).toHaveTextContent('37.1M')
    expect(screen.getByTitle('41,486,344,812')).toHaveTextContent('41.49B')
    expect(screen.getByText('34,005')).toBeInTheDocument()
    expect(screen.getByText('50,830')).toBeInTheDocument()
    expect(screen.getByText('2.23%')).toBeInTheDocument()
    expect(screen.getByText('0.000531%')).toBeInTheDocument()
    expect(screen.getByText('View-based mean')).toBeInTheDocument()
    expect(screen.getByText('Subscriber-based mean')).toBeInTheDocument()
    expect(screen.queryByText(/unique subscriber/i)).not.toBeInTheDocument()
    expect(screen.getByText(/Historical growth unavailable — only one account observation/)).toBeInTheDocument()
    expect(screen.getByText(/not the complete channel history/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Account analytics/ })).toHaveAttribute('href', '/ugc/admin/accounts/acct-yt?ownership=owned')
    expect(screen.queryByRole('button', { name: /Select channel/ })).not.toBeInTheDocument()
    expect(document.querySelector('img')).toBeNull()
  })

  it('shows platform totals from the overview while the current directory page contains one channel', () => {
    renderDashboard({
      overview: { success: true, data: {
        youtubePolicy: { derivedAnalytics: 'approval_pending' },
        youtubeOverview: {
          connectedChannels: 25, verifiedChannels: 20, collectedVideos: 57, reportedVideos: 42_000,
          reportingChannels: 19, channelsWithSamples: 8, videosWithViews: 44, channelsWithViews: 7,
          latestObservedAt: '2026-11-30T13:23:00Z',
        },
      } },
    })
    const overview = within(screen.getByRole('region', { name: 'YouTube platform totals' }))
    expect(overview.getByText('25')).toBeInTheDocument()
    expect(overview.getByText('42,000')).toBeInTheDocument()
    expect(overview.getByText('44 of 57')).toBeInTheDocument()
    expect(overview.queryByText(/pending|derived analytics/i)).not.toBeInTheDocument()
    expect(screen.getByRole('table')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Open analytics for Aditya Music' })).toHaveAttribute('href', '/ugc/admin/accounts/acct-yt?ownership=owned')
  })

  it('ranks videos by title, keeps the provider id off the label, and sizes equal counts equally', () => {
    const { onSort } = renderDashboard()
    const title = 'A very long midnight session title that should stay available in full even when the row only shows two lines'
    expect(screen.getByText(title)).toBeInTheDocument()
    expect(screen.queryByText('nSU3ez_wD-g')).not.toBeInTheDocument()
    expect(screen.queryByText('yYE-2GsehjQ')).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: new RegExp(title) })).toHaveAttribute('href', '/ugc/admin/content/content-nSU3ez_wD-g')
    expect(screen.queryByText('Untitled video')).not.toBeInTheDocument()
    expect(screen.getByText(/Video · 30 Nov/)).toBeInTheDocument()
    expect(screen.getByTitle('1 min 23.6 sec')).toHaveTextContent('83.6s')
    expect(screen.getByText(/Shorts classification unavailable/)).toBeInTheDocument()
    expect(screen.queryByText(/0 shorts/i)).not.toBeInTheDocument()
    expect(screen.getByText('100%')).toBeInTheDocument()
    expect(screen.getByText('10,166')).toBeInTheDocument()
    const monday = screen.getByTitle('Mon: 5').querySelector('i')
    const friday = screen.getByTitle('Fri: 5').querySelector('i')
    expect(monday.style.getPropertyValue('--h')).toBe(friday.style.getPropertyValue('--h'))
    expect(screen.getByTitle('Tue: 0').querySelector('i')).toBeNull()
    expect(screen.getByTitle('15:00 · 1').style.getPropertyValue('--tone')).toBe(screen.getByTitle('16:00 · 1').style.getPropertyValue('--tone'))
    expect(screen.getByTitle('18:00 · 2').style.getPropertyValue('--tone')).not.toBe(screen.getByTitle('15:00 · 1').style.getPropertyValue('--tone'))
    expect(screen.getByTitle('00:00 · 0').style.getPropertyValue('--tone')).toBe('var(--ya-track)')
    fireEvent.click(screen.getByRole('button', { name: 'Views' }))
    expect(onSort).toHaveBeenCalledWith('views')
    fireEvent.click(screen.getByText('Data coverage & methodology'))
    expect(screen.getByText(/Cumulative view-based ratio: 1.94%/)).toBeInTheDocument()
    expect(screen.getByText(/Cumulative subscriber-based ratio: 0.002655%/)).toBeInTheDocument()
    expect(screen.getByText(/not proof of an official collaboration/)).toBeInTheDocument()
    expect(screen.getByText(/The account observation time does not match the video observation time/)).toBeInTheDocument()
  })

  it('selects a second channel by its account id and does not treat missing views as zero', () => {
    const rows = [
      row('acct-yt', 'Validation creator', '@adityamusic', 'Aditya Music'),
      row('acct-other', 'Second creator', '@otherchannel', 'Other Channel'),
    ]
    const { onSelect } = renderDashboard({
      rows,
      directory: { page: 1, pageSize: 10, total: 2 },
      report: report({
        performance: {
          ...report().performance,
          views: { sum: null, average: null, contributingCount: 0 },
        },
      }),
    })
    fireEvent.click(screen.getByRole('button', { name: /Select channel/ }))
    fireEvent.click(screen.getByRole('option', { name: /Other Channel/ }))
    expect(onSelect).toHaveBeenCalledWith('acct-other')
    expect(screen.getByLabelText('Observed views: Unavailable')).toBeInTheDocument()
    expect(screen.queryByLabelText('Observed views: 0')).not.toBeInTheDocument()
  })

  it('shows an empty directory and a retry without inventing analytics', () => {
    const { onRetry } = renderDashboard({
      loading: false,
      error: 'The directory could not be loaded.',
      rows: [],
      selected: null,
      report: null,
    })
    expect(screen.queryByText('37.1M')).not.toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('The directory could not be loaded.')
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(onRetry).toHaveBeenCalled()
    cleanup()
    renderDashboard({ loading: false, error: '', rows: [], selected: null, report: null })
    expect(screen.getByText('No youtube accounts match this search.')).toBeInTheDocument()
  })

  it('collapses withheld derived analytics into one availability notice', () => {
    renderDashboard({
      report: report({
        performance: {
          likes: { status: 'withheld', reason: 'derived_analytics_approval_pending', sum: 980 },
          comments: { status: 'withheld', reason: 'derived_analytics_approval_pending', sum: 5 },
          views: { status: 'withheld', reason: 'derived_analytics_approval_pending', sum: 50830 },
          durationSeconds: { status: 'withheld', reason: 'derived_analytics_approval_pending', average: 83.6 },
          topPerforming: { status: 'withheld', reason: 'derived_analytics_approval_pending', items: report().performance.topPerforming.items },
        },
        engagement: {
          viewBased: { status: 'withheld', reason: 'derived_analytics_approval_pending', meanOfIndividualRates: { status: 'withheld', value: 2.23 } },
          subscriberBased: { status: 'withheld', reason: 'derived_analytics_approval_pending', meanOfIndividualRates: { status: 'withheld', value: 0.000531 } },
        },
        growth: { status: 'withheld', reason: 'derived_analytics_approval_pending', account: { subscribers: { status: 'withheld', observations: 1 } } },
        posting: { status: 'withheld', reason: 'derived_analytics_approval_pending', label: 'withheld', timezone: 'Asia/Kolkata', latestPublishedAt: '2026-11-30T13:23:00.000Z' },
      }),
    })
    expect(screen.getByRole('heading', { name: 'Analytics availability' })).toBeInTheDocument()
    expect(screen.getByText('Derived performance metrics are not offered for YouTube.')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Observed performance' })).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Top-performing videos' })).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Publishing activity' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Views' })).not.toBeInTheDocument()
    expect(screen.queryByText('50,830')).not.toBeInTheDocument()
    expect(screen.queryByText('2.23%')).not.toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: 'Selected channel spotlight' })).getByText('37.1M')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Collection intelligence' })).toBeInTheDocument()
    fireEvent.click(screen.getByText('View analytics availability'))
    expect(screen.getByText('Video rankings.')).toBeInTheDocument()
    expect(screen.getByText('Publishing weekday and hour distributions.')).toBeInTheDocument()
  })
})
