import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import CreatorStudio from './CreatorStudio'

const present = (value) => ({ availability: 'present', value })

function post(id, title, likes) {
  return {
    contentId: id,
    platform: 'instagram',
    format: 'reel',
    title: { availability: 'missing', value: null },
    caption: present(`${title} caption`),
    permalink: { availability: 'missing', value: null },
    thumbnail: { availability: 'missing' },
    publishedAt: '2026-11-08T00:00:00.000Z',
    observedAt: '2026-11-09T00:00:00.000Z',
    likes: present(likes),
    comments: present(10),
    views: present(1000),
    relationship: 'owned',
    classification: {
      availability: 'present',
      status: 'classified',
      primaryGenre: 'education_learning',
      contentTitle: title,
    },
  }
}

const selected = {
  accountOverview: {
    account: { id: 'acc', platform: 'instagram', identityStatus: 'verified', profileUrl: 'https://www.instagram.com/guidexpert.co.in/' },
    profile: { handle: present('guidexpert.co.in'), biography: present('Career guidance') },
    providerReported: { followers: present(319), following: present(8), contentCount: present(34) },
    collected: { tracked: 21, owned: 18, collaboratorAssociated: 3 },
  },
  engagement: {},
  performance: {
    likes: { sum: 317, average: 317 },
    comments: { sum: 10, average: 10 },
    views: { sum: 1000, contributingCount: 1 },
    topPerforming: {
      sort: 'likes',
      rankedCount: 21,
      items: [post('c1', 'JEE mock test', 317), post('c2', 'Second post', 40)],
    },
  },
  formats: { items: [{ format: 'reel', count: 20, percentage: 95.24 }, { format: 'image', count: 1, percentage: 4.76 }] },
  growth: { account: { followers: { observations: 1, series: [] } } },
  dataQuality: {},
}

const filters = { section: 'overview', platform: '', ownership: 'associated', format: '', publishedFrom: '', publishedTo: '', observedAt: '', sort: 'likes', timezone: 'Asia/Kolkata' }

function renderStudio(extra = {}) {
  const onChange = vi.fn()
  render(
    <MemoryRouter>
      <CreatorStudio
        loading={false}
        error=""
        creatorName="GuideXpert"
        accounts={[selected]}
        selected={selected}
        filters={filters}
        search=""
        content={null}
        contentError=""
        onChange={onChange}
        onReset={() => {}}
        {...extra}
      />
    </MemoryRouter>
  )
  return { onChange }
}

describe('creator intelligence workspace', () => {
  it('summarizes the creator without rendering a full post card for every item', () => {
    const { onChange } = renderStudio()
    expect(screen.getByRole('heading', { name: 'GuideXpert' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'All influencers' })).toHaveAttribute('href', '/ugc/admin/influencers')
    expect(screen.getByText('319')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Top content' })).toBeInTheDocument()
    expect(screen.getByText('Highest in this analyzed sample, 21 ranked. Not a lifetime ranking.')).toBeInTheDocument()
    expect(screen.getAllByText('JEE mock test').length).toBeGreaterThan(0)
    expect(screen.queryByText(/Discover creators through their content/)).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Collected content' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Explore all 21 posts' }))
    expect(onChange).toHaveBeenCalledWith({ section: 'content' })
  })

  it('shows one selected post in the content inspector', () => {
    renderStudio({
      filters: { ...filters, section: 'content' },
      content: {
        content: {
          page: 1,
          pageSize: 10,
          total: 2,
          sort: 'likes',
          items: [post('c1', 'JEE mock test', 317), post('c2', 'Second post', 40)],
        },
      },
    })
    expect(screen.getByRole('heading', { name: 'Selected content' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Selected content' })).toHaveTextContent('JEE mock test')
    fireEvent.click(screen.getByRole('button', { name: /Second post/ }))
    expect(screen.getByRole('region', { name: 'Selected content' })).toHaveTextContent('Second post')
    expect(screen.getByRole('region', { name: 'Selected content' })).not.toHaveTextContent('JEE mock test')
  })

  it('renders V3 charcoal header, genre ring, missing-ranking state, and More navigation cleanly', () => {
    const rich = {
      ...selected,
      engagement: {
        followerBased: { status: 'insufficient_data', meanOfIndividualRates: null },
        viewBased: { status: 'insufficient_data', meanOfIndividualRates: null },
      },
      performance: {
        likes: { sum: 0, average: null, contributingCount: 0 },
        comments: { sum: 7, average: 1.4, contributingCount: 5 },
        views: { sum: 9176, average: 1835.2, contributingCount: 5 },
        topPerforming: { sort: 'likes', rankedCount: 0, items: [] },
      },
      formats: {
        items: [
          { format: 'reel', count: 5, percentage: 71.43 },
          { format: 'carousel', count: 2, percentage: 28.57 },
        ],
      },
      genres: {
        availability: 'present',
        dominant: { genre: 'entertainment_comedy', status: 'insufficient_sample' },
        sample: { content: 7, classified: 3, unclassified: 0, reviewRequired: 1, pending: 4, queued: 4 },
        distribution: [
          { genre: 'entertainment_comedy', name: 'Entertainment and Comedy', count: 2 },
          { genre: 'music_dance', name: 'Music and Dance', count: 1 },
        ],
        contentIntelligence: {
          availability: 'present',
          sampleSize: 3,
          nicheClaimAllowed: false,
          nicheNote: 'Sample size is below 5 classified posts; niche claims are not warranted.',
          topics: [{ id: 'comedy', count: 2 }],
        },
      },
      dataQuality: {
        metrics: {
          likes: { present: 0, zero: 0, missing: 7, hidden: 0, unsupported: 0 },
          comments: { present: 5, zero: 0, missing: 2, hidden: 0, unsupported: 0 },
          views: { present: 5, zero: 0, missing: 2, hidden: 0, unsupported: 0 },
        },
      },
    }

    const { onChange } = renderStudio({
      selected: rich,
      accounts: [rich],
      creatorRecord: { id: 'cr-1', displayName: 'GuideXpert', status: 'active', accounts: [{ id: 'acc', platform: 'instagram', handle: 'guidexpert.co.in', identityStatus: 'verified' }] },
      influencerRows: [{ id: 'acc', automaticSynchronization: 'enabled' }],
    })

    expect(screen.getByText('9,176')).toBeInTheDocument()
    expect(screen.getByText('Views available for 5 of 7 collected items.')).toBeInTheDocument()
    expect(screen.getByText('42.86%')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: '3 of 7 classified' })).toBeInTheDocument()
    expect(screen.getByText('Limited classified sample')).toBeInTheDocument()
    expect(screen.getByText('Automatic tracking on')).toBeInTheDocument()
    expect(screen.getByText('Likes ranking unavailable')).toBeInTheDocument()
    expect(screen.queryByRole('img', { name: 'Audience growth series' })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Switch to Views' }))
    expect(onChange).toHaveBeenCalledWith({ sort: 'views' })

    fireEvent.click(screen.getByRole('button', { name: /More/ }))
    expect(screen.getByRole('menuitem', { name: 'Posting activity' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('menuitem', { name: 'Collection & Sync' }))
    expect(onChange).toHaveBeenCalledWith({ section: 'collection' })
  })

  it('renders a compact audience sparkline only when multiple valid observations exist', () => {
    const multiObs = {
      ...selected,
      growth: {
        account: {
          followers: {
            observations: 3,
            series: [
              { observedAt: '2026-11-20T00:00:00.000Z', value: 280 },
              { observedAt: '2026-11-28T00:00:00.000Z', value: 300 },
              { observedAt: '2026-12-05T00:00:00.000Z', value: 319 },
            ],
          },
        },
      },
    }
    renderStudio({ selected: multiObs, accounts: [multiObs] })
    expect(screen.getByText('3 observations')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Audience growth series' })).toBeInTheDocument()
  })
})
