import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'

vi.mock('../../../utils/adminApi', () => ({
  getUgcGenreWorkspace: vi.fn(),
  getUgcGenreQueue: vi.fn(),
  getUgcGenreDiscovery: vi.fn(),
  postUgcGenreReview: vi.fn(),
  getUgcAnalyticsContent: vi.fn(),
  getUgcContentPerformance: vi.fn(),
}))

import { getUgcAnalyticsContent, getUgcContentPerformance, getUgcGenreDiscovery, getUgcGenreQueue, getUgcGenreWorkspace, postUgcGenreReview } from '../../../utils/adminApi'
import GenreWorkspace from './GenreWorkspace'
import UgcContentAnalyticsPage from './ContentPage'

const workspace = {
  success: true,
  data: {
    availability: 'present',
    liveInference: 'disabled',
    eligible: 2,
    pending: 0,
    reviewRequired: 1,
    sampleNote: 'Collected content is a sample, not the whole library.',
    sample: { content: 2, classified: 1, unclassified: 1, pending: 0, reviewRequired: 1 },
    distribution: [{ genre: 'technology_ai', name: 'Technology and AI', count: 1 }],
    performance: [{ genre: 'technology_ai', name: 'Technology and AI', content: 1, likes: { average: 10, median: 10 }, comments: { average: 2, median: 2 }, views: { status: 'insufficient_data' }, postingFrequency: { status: 'insufficient_data' }, historicalPerformance: { status: 'insufficient_data' } }],
    influencers: [{ id: 'creator-1', label: 'Ada' }],
    content: [{ id: 'post-1', label: 'Python tutorial' }],
    taxonomy: [{ id: 'technology_ai', name: 'Technology and AI' }, { id: 'education_learning', name: 'Education and Learning' }],
  },
}

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('genre workspace', () => {
  it('shows the honest unavailable state when the API has no classifications', async () => {
    getUgcGenreWorkspace.mockResolvedValue({ success: false, status: 404, message: 'This API process does not expose genre intelligence.' })
    getUgcGenreQueue.mockResolvedValue({ success: false, status: 404, message: 'Queue unavailable' })
    render(<MemoryRouter><GenreWorkspace /></MemoryRouter>)
    expect((await screen.findAllByText(/No stored genre classification is available/)).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/does not call Gemini/).length).toBeGreaterThan(0)
    expect(screen.queryByRole('button', { name: /gemini/i })).not.toBeInTheDocument()
    expect(screen.getAllByRole('heading', { name: 'Discover by genre' })).toHaveLength(1)
    expect(screen.queryByRole('button', { name: 'Save human review' })).not.toBeInTheDocument()
  })

  it('filters discovery and keeps human review off the analytics page', async () => {
    getUgcGenreWorkspace.mockResolvedValue(workspace)
    getUgcGenreQueue.mockResolvedValue({
      success: true,
      data: { geminiEnabled: false, items: [{ attemptId: 'a1', contentId: 'post-1', classificationId: 'class-1', state: 'classified', primaryGenre: 'technology_ai', contentType: 'reel', permalink: 'https://www.instagram.com/reel/example/', missingEvidence: ['transcript'], confidenceIndicator: 'low', caption: 'A Python tip' }] },
    })
    getUgcGenreDiscovery.mockResolvedValue({
      success: true,
      data: { influencers: [{ accountId: 'acct-1', creatorId: 'creator-1', displayName: 'Ada', platform: 'instagram', fit: 'insufficient_data', reason: 'one_post_is_not_a_strong_fit', strong: false }] },
    })
    render(<MemoryRouter><GenreWorkspace /></MemoryRouter>)
    expect(await screen.findByText(/Technology and AI/)).toBeInTheDocument()
    expect(screen.getByText(/1 · 100%/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Open review queue/i })).toHaveAttribute('href', '/ugc/admin/genres/review')
    expect(screen.queryByRole('button', { name: 'Save human review' })).not.toBeInTheDocument()
    expect(screen.getAllByRole('heading', { name: 'Discover by genre' })).toHaveLength(1)
    expect(screen.getAllByRole('heading', { name: 'Human review' })).toHaveLength(1)

    fireEvent.click(screen.getByRole('button', { name: /More filters/i }))
    fireEvent.change(screen.getByLabelText('Dominant genre'), { target: { value: 'technology_ai' } })
    fireEvent.click(screen.getAllByRole('button', { name: 'Apply filters' })[0])
    expect(getUgcGenreDiscovery).toHaveBeenCalledWith(expect.objectContaining({ dominantGenre: 'technology_ai' }))
    expect(await screen.findByText(/one_post_is_not_a_strong_fit/)).toBeInTheDocument()
    expect(JSON.stringify(postUgcGenreReview.mock.calls)).not.toMatch(/gemini/i)
  })

  it('shows stored content intelligence and the real missing reason', async () => {
    getUgcContentPerformance.mockResolvedValue({ success: false, status: 404, message: 'not found' })
    getUgcAnalyticsContent.mockResolvedValueOnce({
      success: true,
      data: {
        content: { platform: 'instagram', format: 'reel', platformContentId: 'post-1', title: { availability: 'missing' }, caption: { availability: 'present', value: 'A Python tutorial' }, description: { availability: 'missing' }, permalink: { availability: 'missing' }, publishedAt: '2026-12-03T00:00:00.000Z', observedAt: '2026-12-03T00:00:00.000Z', relationship: 'owned', likes: { availability: 'present', value: 10 }, comments: { availability: 'present', value: 2 }, views: { availability: 'missing' }, plays: { availability: 'unsupported' } },
        account: { id: 'acct-1' },
        history: { likes: [], comments: [], views: [] },
        engagement: { viewBased: { status: 'insufficient_data' } },
        dataQuality: { historicalSufficiency: 'insufficient_data', ownershipLimitation: 'Ownership is not a collaboration.' },
        originalCaption: { availability: 'present', value: 'A Python tutorial' },
        relatedContent: { availability: 'empty', items: [], matchingNote: 'Deterministic Mongo match.' },
        classification: {
          availability: 'present',
          primaryGenre: 'technology_ai',
          secondaryGenres: ['education_learning'],
          detailedGenre: 'coding tip',
          contentTitle: 'Python for beginners',
          contentSummary: 'A short tip about Python loops.',
          contentIntent: 'educational',
          topics: ['technology_ai'],
          contentFormat: 'reel',
          language: 'en',
          languages: ['en'],
          keywords: ['python'],
          keyTakeaways: ['Use for-loops carefully'],
          evidenceLevel: 'metadata_only',
          evidenceCoverage: { caption: true, frames: false, slides: false, transcript: false, audio: false, note: 'Caption only.' },
          confidenceIndicator: 'low',
          confidenceMeaning: 'model_reported_uncalibrated',
          explanation: 'Only text metadata was supplied.',
          reviewStatus: 'approved',
          version: 1,
          modelId: 'gpt-6-luna',
          promptVersion: 'ugc-genre-prompt-2',
          taxonomyVersion: 'ugc-genres-1',
          missingEvidence: ['transcript'],
        },
      },
    })
    render(<MemoryRouter initialEntries={['/ugc/admin/content/post-1']}><Routes><Route path="/ugc/admin/content/:contentId" element={<UgcContentAnalyticsPage />} /></Routes></MemoryRouter>)
    expect(await screen.findByRole('heading', { name: 'Python for beginners' })).toBeInTheDocument()
    expect(screen.getByLabelText('Content intelligence')).toBeInTheDocument()
    expect(screen.getByText(/Primary technology_ai/)).toBeInTheDocument()
    expect(screen.getByText(/Only text metadata was supplied/)).toBeInTheDocument()
    expect(screen.getByLabelText('Related content')).toBeInTheDocument()
    expect(screen.getByLabelText('Original caption')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Show influencer caption/ }))
    expect(screen.getByText('A Python tutorial')).toBeInTheDocument()
    cleanup()
    getUgcAnalyticsContent.mockResolvedValueOnce({
      success: true,
      data: {
        content: { platform: 'instagram', format: 'reel', platformContentId: 'post-2', title: { availability: 'missing' }, caption: { availability: 'present', value: 'Caption' }, description: { availability: 'missing' }, permalink: { availability: 'missing' }, publishedAt: null, observedAt: null, relationship: 'owned', likes: { availability: 'missing' }, comments: { availability: 'missing' }, views: { availability: 'missing' }, plays: { availability: 'missing' } },
        account: { id: 'acct-1' },
        history: { likes: [], comments: [], views: [] },
        engagement: { viewBased: { status: 'insufficient_data' } },
        dataQuality: { historicalSufficiency: 'insufficient_data', ownershipLimitation: 'Ownership is not a collaboration.' },
        relatedContent: { availability: 'unavailable', reason: 'no_stored_classification', items: [] },
      },
    })
    render(<MemoryRouter initialEntries={['/ugc/admin/content/post-2']}><Routes><Route path="/ugc/admin/content/:contentId" element={<UgcContentAnalyticsPage />} /></Routes></MemoryRouter>)
    expect((await screen.findAllByText(/not_classified/)).length).toBeGreaterThan(0)
  })

  it('focuses review on /genres/review and saves without a model request', async () => {
    getUgcGenreWorkspace.mockResolvedValue(workspace)
    getUgcGenreQueue.mockResolvedValue({
      success: true,
      data: {
        geminiEnabled: false,
        items: [{
          attemptId: 'a1',
          contentId: 'post-1',
          classificationId: 'class-1',
          state: 'classified',
          primaryGenre: 'technology_ai',
          contentTitle: 'Python tip',
          contentType: 'reel',
          permalink: 'https://www.instagram.com/reel/example/',
          missingEvidence: ['transcript'],
          confidenceIndicator: 'low',
          caption: 'A Python tip',
          topics: ['python'],
          languages: ['en'],
        }],
      },
    })
    getUgcGenreDiscovery.mockResolvedValue({
      success: true,
      data: {
        matchingMode: 'keyword_exact',
        matchingNote: 'Deterministic keyword/exact field matching over stored classifications. Not semantic search.',
        influencers: [{
          accountId: 'acct-1',
          creatorId: 'creator-1',
          displayName: 'Ada',
          platform: 'instagram',
          fit: 'match',
          strong: true,
          matchedPosts: 2,
          matchReasons: [{ kind: 'topic', value: 'python' }, { kind: 'matched_posts', value: 2 }],
          matchingNote: 'Deterministic keyword/exact field matching over stored classifications. Not semantic search.',
        }],
      },
    })
    postUgcGenreReview.mockResolvedValue({ success: true, data: { liveInference: 'disabled' } })
    render(
      <MemoryRouter initialEntries={['/ugc/admin/genres/review']}>
        <Routes>
          <Route path="/ugc/admin/genres/review" element={<GenreWorkspace />} />
        </Routes>
      </MemoryRouter>,
    )
    expect(await screen.findByLabelText('Review mode')).toBeInTheDocument()
    expect(screen.queryByLabelText('Genre filters')).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /Classification studio/i })).toBeInTheDocument()
    expect(screen.getAllByText('Python tip').length).toBeGreaterThan(0)
    expect(screen.getByText('Transcript')).toBeInTheDocument()
    expect(screen.getAllByText('Missing').length).toBeGreaterThan(0)
    expect(screen.queryByRole('combobox', { name: 'Review action' })).not.toBeInTheDocument()
    expect(screen.getByRole('radiogroup', { name: 'Review action' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'View original post' })).toHaveAttribute('href', 'https://www.instagram.com/reel/example/')
    expect(screen.getAllByText('Not reported').length).toBeGreaterThan(0)

    fireEvent.click(screen.getByRole('radio', { name: /Correct classification/i }))
    expect(screen.getByLabelText('Content title')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('radio', { name: /Approve stored suggestion/i }))
    fireEvent.click(screen.getByRole('button', { name: 'Save human review' }))
    expect(postUgcGenreReview).toHaveBeenCalledWith(expect.objectContaining({ classificationId: 'class-1', action: 'approve' }))
    expect(JSON.stringify(postUgcGenreReview.mock.calls)).not.toMatch(/gemini/i)
    expect(await screen.findByText(/Gemini was not called/)).toBeInTheDocument()

    cleanup()
    render(<MemoryRouter initialEntries={['/ugc/admin/genres']}><Routes><Route path="/ugc/admin/genres" element={<GenreWorkspace />} /></Routes></MemoryRouter>)
    expect(await screen.findByLabelText('Genre filters')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /More filters/i }))
    const panel = screen.getByRole('dialog', { name: 'Advanced filters' })
    fireEvent.change(within(panel).getByLabelText('Topic'), { target: { value: 'python' } })
    fireEvent.click(within(panel).getByRole('button', { name: 'Apply filters' }))
    expect(getUgcGenreDiscovery).toHaveBeenCalledWith(expect.objectContaining({ topic: 'python' }))
    expect(await screen.findByText(/Reasons: topic=python/)).toBeInTheDocument()
    expect(screen.getByText(/matched posts 2/i)).toBeInTheDocument()
  })
})
