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
})
