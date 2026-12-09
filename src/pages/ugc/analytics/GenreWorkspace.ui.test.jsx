import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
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
  it('applying discovery-only filters sends one discovery request and does not reload the workspace', async () => {
    getUgcGenreWorkspace.mockResolvedValue(workspace)
    getUgcGenreQueue.mockResolvedValue({ success: true, data: { geminiEnabled: false, items: [] } })
    getUgcGenreDiscovery.mockResolvedValue({
      success: true,
      data: { influencers: [{ accountId: 'acct-1', creatorId: 'creator-1', displayName: 'Ada', platform: 'instagram', fit: 'insufficient_data', reason: 'one_post_is_not_a_strong_fit', strong: false }] },
    })
    render(<MemoryRouter><GenreWorkspace /></MemoryRouter>)
    expect(await screen.findByText(/Technology and AI/)).toBeInTheDocument()
    const workspaceReads = getUgcGenreWorkspace.mock.calls.length
    expect(getUgcGenreDiscovery).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: /More filters/i }))
    fireEvent.change(screen.getByLabelText('Dominant genre'), { target: { value: 'technology_ai' } })
    fireEvent.click(screen.getAllByRole('button', { name: 'Apply filters' })[0])
    expect(await screen.findByText(/one_post_is_not_a_strong_fit/)).toBeInTheDocument()
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(getUgcGenreDiscovery).toHaveBeenCalledTimes(1)
    expect(getUgcGenreDiscovery).toHaveBeenCalledWith(expect.objectContaining({ dominantGenre: 'technology_ai' }))
    // The dominant genre is a discovery filter: the workspace summary does not depend on it.
    expect(getUgcGenreWorkspace).toHaveBeenCalledTimes(workspaceReads)
  })

  it('links every discovered post to its original and never opens or copies it for the admin', async () => {
    const REEL = 'https://www.instagram.com/reel/DaxoX5GIIer/'
    getUgcGenreWorkspace.mockResolvedValue({
      ...workspace,
      data: {
        ...workspace.data,
        content: [
          { id: 'post-1', label: 'Python tutorial', platform: 'instagram', format: 'reel', permalink: { value: REEL, availability: 'present' } },
          { id: 'post-2', label: 'Old post', platform: 'instagram', format: 'image', permalink: { value: null, availability: 'missing' } },
        ],
      },
    })
    getUgcGenreQueue.mockResolvedValue({ success: true, data: { geminiEnabled: false, items: [] } })
    getUgcGenreDiscovery.mockResolvedValue({
      success: true,
      data: {
        influencers: [{
          accountId: 'acct-1', creatorId: 'creator-1', displayName: 'Ada', platform: 'instagram', fit: 'strong', strong: true,
          matchedPosts: 1,
          matchedContent: [{ contentId: 'post-1', platform: 'instagram', format: 'carousel', permalink: { value: 'https://www.instagram.com/p/DanBHITIMbZ/', availability: 'present' } }],
        }],
      },
    })
    const fetchSpy = vi.fn()
    vi.stubGlobal('fetch', fetchSpy)
    render(<MemoryRouter><GenreWorkspace /></MemoryRouter>)
    expect(await screen.findByText(/Technology and AI/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /More filters/i }))
    fireEvent.change(screen.getByLabelText('Dominant genre'), { target: { value: 'technology_ai' } })
    fireEvent.click(screen.getAllByRole('button', { name: 'Apply filters' })[0])
    const carousel = await screen.findByRole('link', { name: /View carousel, opens in a new tab/ })
    expect(carousel).toHaveAttribute('href', 'https://www.instagram.com/p/DanBHITIMbZ/')
    expect(carousel).toHaveAttribute('target', '_blank')
    const reel = screen.getByRole('link', { name: /Watch reel, opens in a new tab/ })
    expect(reel).toHaveAttribute('href', REEL)
    expect(reel).toHaveAttribute('rel', 'noopener noreferrer')
    expect(screen.getAllByText('Original link unavailable').length).toBeGreaterThan(0)
    expect(fetchSpy).not.toHaveBeenCalled()
    expect(postUgcGenreReview).not.toHaveBeenCalled()
    vi.unstubAllGlobals()
  })

  it('renders a stored thumbnail and observed counts on the discovery card without fetching media', async () => {
    const thumb = 'https://scontent.cdninstagram.com/v/t51.reel.jpg'
    getUgcGenreWorkspace.mockResolvedValue(workspace)
    getUgcGenreQueue.mockResolvedValue({
      success: true,
      data: {
        geminiEnabled: false,
        items: [{
          contentId: 'post-9',
          state: 'insufficient_evidence',
          primaryGenre: 'technology_ai',
          contentTitle: 'Campus reel',
          contentType: 'reel',
          platform: 'instagram',
          caption: 'Besties beyond the office and a very long caption',
          likes: { availability: 'present', value: 432 },
          comments: { availability: 'present', value: 10 },
          views: { availability: 'missing' },
          thumbnail: { url: thumb, availability: 'present' },
          permalink: { value: 'https://www.instagram.com/reel/DaxoX5GIIer/', availability: 'present' },
        }],
      },
    })
    getUgcGenreDiscovery.mockResolvedValue({
      success: true,
      data: {
        influencers: [{
          accountId: 'acct-9',
          creatorId: 'creator-1',
          displayName: 'Ada',
          platform: 'instagram',
          fit: 'insufficient_data',
          strong: false,
          reason: 'one_post_is_not_a_strong_fit',
          matchedPosts: 1,
          matchedContent: [{
            contentId: 'post-9',
            platform: 'instagram',
            format: 'reel',
            permalink: { value: 'https://www.instagram.com/reel/DaxoX5GIIer/', availability: 'present' },
          }],
        }],
      },
    })
    const fetchSpy = vi.fn()
    vi.stubGlobal('fetch', fetchSpy)
    render(
      <MemoryRouter initialEntries={['/ugc/admin/genres?topic=python']}>
        <Routes>
          <Route path="/ugc/admin/genres" element={<GenreWorkspace />} />
        </Routes>
      </MemoryRouter>,
    )
    expect(await screen.findByText('432')).toBeInTheDocument()
    expect(screen.getAllByText('Campus reel').length).toBeGreaterThan(0)
    const card = screen.getByRole('article', { name: 'Campus reel' })
    expect(card.querySelector(`img[src="${thumb}"]`)).toBeTruthy()
    expect(within(card).getByLabelText('Views, Not stored')).toBeInTheDocument()
    expect(within(card).getByText('Insufficient evidence')).toBeInTheDocument()
    expect(fetchSpy).not.toHaveBeenCalled()
    vi.unstubAllGlobals()
  })

  it('shows the honest unavailable state when the API has no classifications', async () => {
    getUgcGenreWorkspace.mockResolvedValue({ success: false, status: 404, message: 'This API process does not expose genre intelligence.' })
    getUgcGenreQueue.mockResolvedValue({ success: false, status: 404, message: 'Queue unavailable' })
    render(<MemoryRouter><GenreWorkspace /></MemoryRouter>)
    expect((await screen.findAllByText(/No stored genre classification is available/)).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/does not call Gemini/).length).toBeGreaterThan(0)
    expect(screen.queryByRole('button', { name: /gemini/i })).not.toBeInTheDocument()
    expect(screen.getAllByRole('heading', { name: 'Creator discovery' })).toHaveLength(1)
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
    expect(screen.getByText(/100% of the classified sample/)).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: /Open review studio/i }).every((link) => link.getAttribute('href') === '/ugc/admin/genres/review')).toBe(true)
    expect(screen.queryByRole('button', { name: 'Save human review' })).not.toBeInTheDocument()
    expect(screen.getAllByRole('heading', { name: 'Creator discovery' })).toHaveLength(1)
    expect(screen.getAllByRole('heading', { name: 'Human review workspace' })).toHaveLength(1)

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
    expect(screen.getByLabelText('AI classification')).toBeInTheDocument()
    // Stored enums are shown as readable labels. The stored values are not changed.
    expect(screen.getAllByText('Technology and AI').length).toBeGreaterThan(0)
    // Topics are free text from the stored classification and are shown exactly as stored.
    expect(screen.getByText(/Only text metadata was supplied/)).toBeInTheDocument()
    expect(screen.getByLabelText('Related content')).toBeInTheDocument()
    expect(screen.getByLabelText('Original caption')).toBeInTheDocument()
    // A short original caption is shown in full, separately from the AI title.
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
    expect((await screen.findAllByText(/Not classified/)).length).toBeGreaterThan(0)
    expect(screen.queryByText(/not_classified/)).not.toBeInTheDocument()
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
    expect(screen.getByRole('heading', { name: /Human review/i })).toBeInTheDocument()
    expect(screen.getByText('Review content, verify genres and approve classifications.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Processing monitor/i })).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('region', { name: 'Processing control center' })).not.toBeInTheDocument()
    expect(screen.getAllByText('Python tip').length).toBeGreaterThan(0)
    expect(screen.getByText('Transcript')).toBeInTheDocument()
    expect(screen.getAllByText('Missing').length).toBeGreaterThan(0)
    expect(screen.queryByRole('combobox', { name: 'Review action' })).not.toBeInTheDocument()
    expect(screen.queryByRole('radiogroup', { name: 'Review action' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Approve & next' })).toBeInTheDocument()
    const original = screen.getByRole('link', { name: 'Watch original reel' })
    expect(original).toHaveAttribute('href', 'https://www.instagram.com/reel/example/')
    expect(original).toHaveAttribute('target', '_blank')
    expect(original).toHaveAttribute('rel', 'noopener noreferrer')
    fireEvent.click(screen.getByRole('button', { name: '+ Reviewer notes' }))
    fireEvent.change(screen.getByLabelText('Review note'), { target: { value: 'Check the spoken intro' } })
    fireEvent.click(original)
    expect(screen.getByLabelText('Review note')).toHaveValue('Check the spoken intro')
    expect(screen.getByRole('button', { name: /Python tip/ })).toHaveAttribute('data-selected', 'true')
    expect(screen.getAllByText('Not reported').length).toBeGreaterThan(0)

    fireEvent.click(screen.getByRole('button', { name: 'Correct genre' }))
    expect(screen.getByRole('dialog', { name: 'Correct genre' })).toBeInTheDocument()
    expect(screen.getByLabelText('Content title')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    fireEvent.click(screen.getByRole('button', { name: 'Approve & next' }))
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

  it('opens the stored original for the selected record and keeps the review form', async () => {
    const reelThumb = 'https://scontent.cdninstagram.com/v/t51.reel.jpg'
    const slideOne = 'https://scontent.cdninstagram.com/v/t51.slide-1.jpg'
    const slideTwo = 'https://scontent.cdninstagram.com/v/t51.slide-2.jpg'
    const youtubeThumb = 'https://i.ytimg.com/vi/abcdefghijk/hqdefault.jpg'
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } })
    getUgcGenreWorkspace.mockResolvedValue(workspace)
    getUgcGenreQueue.mockResolvedValue({
      success: true,
      data: {
        geminiEnabled: false,
        items: [
          {
            attemptId: 'reel',
            contentId: 'reel',
            classificationId: 'class-reel',
            state: 'classified',
            contentTitle: 'Campus reel',
            platform: 'instagram',
            contentType: 'reel',
            permalink: 'https://www.instagram.com/reel/DaK8b0FOpqF/',
            caption: 'A campus reel #Campus',
            hashtags: ['#Campus'],
            creators: [{ displayName: 'Ada', username: 'ada' }],
            publishedAt: '2026-12-01T08:00:00.000Z',
            durationSeconds: 42,
            likes: { value: 15, availability: 'present' },
            comments: { value: null, availability: 'missing' },
            views: { value: 14893, availability: 'present' },
            thumbnail: { url: reelThumb, availability: 'present' },
            primaryGenre: 'lifestyle',
          },
          {
            attemptId: 'image',
            contentId: 'image',
            classificationId: 'class-image',
            state: 'classified',
            contentTitle: 'Still frame',
            platform: 'instagram',
            contentType: 'image',
            permalink: 'https://www.instagram.com/p/STILL1/',
            caption: 'A still',
            creators: [{ displayName: 'Ada', username: 'ada' }],
            thumbnail: { url: 'https://scontent.cdninstagram.com/v/t51.still.jpg', availability: 'present' },
          },
          {
            attemptId: 'video',
            contentId: 'video',
            classificationId: 'class-video',
            state: 'classified',
            contentTitle: 'Lecture clip',
            platform: 'instagram',
            contentType: 'video',
            permalink: 'https://www.instagram.com/p/VIDEO1/',
            thumbnail: { url: 'https://scontent.cdninstagram.com/v/t51.video.jpg', availability: 'present' },
          },
          {
            attemptId: 'carousel',
            contentId: 'carousel',
            classificationId: 'class-carousel',
            state: 'classified',
            contentTitle: 'Campus slides',
            platform: 'instagram',
            contentType: 'carousel',
            permalink: 'https://www.instagram.com/p/CAROUSEL1/',
            thumbnail: { url: slideOne, availability: 'present' },
            carouselThumbnails: [slideOne, slideTwo],
          },
          {
            attemptId: 'youtube',
            contentId: 'youtube',
            classificationId: 'class-youtube',
            state: 'classified',
            contentTitle: 'Channel lecture',
            platform: 'youtube',
            contentType: 'video',
            permalink: 'https://www.youtube.com/watch?v=abcdefghijk',
            thumbnail: { url: youtubeThumb, availability: 'present' },
          },
          {
            attemptId: 'missing',
            contentId: 'missing',
            classificationId: 'class-missing',
            state: 'classified',
            contentTitle: 'Unlinked post',
            platform: 'instagram',
            contentType: 'reel',
            permalink: null,
            thumbnail: { url: null, availability: 'missing' },
          },
          {
            attemptId: 'expired',
            contentId: 'expired',
            classificationId: 'class-expired',
            state: 'classified',
            contentTitle: 'Expired cover',
            platform: 'instagram',
            contentType: 'reel',
            permalink: 'https://www.instagram.com/reel/EXPIRED1/',
            thumbnail: { url: 'https://scontent.cdninstagram.com/v/t51.old.jpg', availability: 'expired' },
          },
        ],
      },
    })
    getUgcGenreDiscovery.mockResolvedValue({ success: true, data: { influencers: [] } })
    const view = render(
      <div className="ugc-shell" data-theme="dark">
        <MemoryRouter initialEntries={['/ugc/admin/genres/review']}>
          <Routes>
            <Route path="/ugc/admin/genres/review" element={<GenreWorkspace />} />
          </Routes>
        </MemoryRouter>
      </div>,
    )
    expect(await screen.findByRole('link', { name: 'Watch original reel' })).toHaveAttribute('href', 'https://www.instagram.com/reel/DaK8b0FOpqF/')
    expect(view.container.querySelector('img')).toHaveAttribute('src', reelThumb)
    expect(view.container.querySelector('.ugc-genre-play')).not.toBeNull()
    expect(screen.getAllByText('Ada · @ada').length).toBeGreaterThan(0)
    expect(screen.getByText('#Campus')).toBeInTheDocument()
    expect(screen.getByText('15')).toBeInTheDocument()
    expect(screen.getByText('14,893')).toBeInTheDocument()
    expect(screen.getByText('0:42')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: '+ Reviewer notes' }))
    fireEvent.change(screen.getByLabelText('Review note'), { target: { value: 'Keep this note' } })
    fireEvent.click(screen.getByRole('button', { name: 'Copy link' }))
    expect(await screen.findByRole('button', { name: 'Link copied' })).toBeInTheDocument()
    expect(writeText).toHaveBeenCalledWith('https://www.instagram.com/reel/DaK8b0FOpqF/')
    expect(screen.getByLabelText('Review note')).toHaveValue('Keep this note')
    fireEvent.error(view.container.querySelector('img'))
    expect(screen.getByText('Thumbnail unavailable')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Watch original reel' })).toHaveAttribute('href', 'https://www.instagram.com/reel/DaK8b0FOpqF/')

    fireEvent.click(screen.getByRole('button', { name: /Still frame/ }))
    expect(screen.getByRole('link', { name: 'View original post' })).toHaveAttribute('href', 'https://www.instagram.com/p/STILL1/')
    expect(view.container.querySelector('.ugc-genre-play')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: '+ Reviewer notes' }))
    expect(screen.getByLabelText('Review note')).toHaveValue('')

    fireEvent.click(screen.getByRole('button', { name: /Lecture clip/ }))
    expect(screen.getByRole('link', { name: 'Watch original video' })).toHaveAttribute('href', 'https://www.instagram.com/p/VIDEO1/')
    expect(view.container.querySelector('.ugc-genre-play')).not.toBeNull()

    fireEvent.click(screen.getByRole('button', { name: /Campus slides/ }))
    expect(screen.getByRole('link', { name: 'View original carousel' })).toHaveAttribute('href', 'https://www.instagram.com/p/CAROUSEL1/')
    expect(view.container.querySelector('img')).toHaveAttribute('src', slideOne)
    fireEvent.click(screen.getByRole('button', { name: 'Next slide' }))
    expect(view.container.querySelector('img')).toHaveAttribute('src', slideTwo)
    expect(screen.getByText('Slide 2 of 2')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /Channel lecture/ }))
    expect(screen.getByRole('link', { name: 'Watch on YouTube' })).toHaveAttribute('href', 'https://www.youtube.com/watch?v=abcdefghijk')

    fireEvent.click(screen.getByRole('button', { name: /Unlinked post/ }))
    expect(screen.getByText('No permitted original-post link is stored.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Copy link' })).toBeDisabled()
    expect(screen.queryByRole('link', { name: /Watch original|View original|Watch on YouTube/ })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /Expired cover/ }))
    expect(screen.getByText('Stored thumbnail expired')).toBeInTheDocument()
    expect(view.container.querySelector('img')).toBeNull()
    expect(screen.getByRole('link', { name: 'Watch original reel' })).toHaveAttribute('href', 'https://www.instagram.com/reel/EXPIRED1/')
    expect(screen.getByRole('link', { name: 'Watch original reel, thumbnail' })).toHaveAttribute('href', 'https://www.instagram.com/reel/EXPIRED1/')
  })

  it('opens the next loaded record only after a successful review', async () => {
    getUgcGenreWorkspace.mockResolvedValue(workspace)
    getUgcGenreQueue.mockResolvedValue({
      success: true,
      data: {
        items: [
          { attemptId: 'a', classificationId: 'class-1', state: 'classified', contentTitle: 'First post', contentType: 'image', platform: 'instagram' },
          { attemptId: 'b', classificationId: 'class-2', state: 'classified', contentTitle: 'Second post', contentType: 'image', platform: 'instagram' },
        ],
      },
    })
    postUgcGenreReview.mockResolvedValue({ success: true, data: { liveInference: 'disabled' } })
    render(<MemoryRouter initialEntries={['/ugc/admin/genres/review']}><Routes><Route path="/ugc/admin/genres/review" element={<GenreWorkspace />} /></Routes></MemoryRouter>)
    expect(await screen.findByRole('button', { name: /First post/ })).toHaveAttribute('data-selected', 'true')
    fireEvent.click(screen.getByRole('button', { name: 'Approve & next' }))
    expect(postUgcGenreReview).toHaveBeenCalledTimes(1)
    expect(postUgcGenreReview).toHaveBeenCalledWith(expect.objectContaining({ classificationId: 'class-1', action: 'approve' }))
    expect(await screen.findByRole('button', { name: /Second post/ })).toHaveAttribute('data-selected', 'true')
    expect(screen.getByText('1 reviewed this session')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('tab', { name: /Reviewed/ }))
    fireEvent.click(screen.getByRole('button', { name: /First post/ }))
    fireEvent.click(screen.getByLabelText('Auto-advance after successful review'))
    postUgcGenreReview.mockClear()
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }))
    expect(await screen.findByText(/Gemini was not called/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /First post/ })).toHaveAttribute('data-selected', 'true')
  })

  it('stays on the record when a review fails and does not count a skip', async () => {
    getUgcGenreWorkspace.mockResolvedValue(workspace)
    getUgcGenreQueue.mockResolvedValue({
      success: true,
      data: {
        items: [
          { attemptId: 'a', classificationId: 'class-1', state: 'classified', contentTitle: 'First post', contentType: 'image' },
          { attemptId: 'b', classificationId: 'class-2', state: 'classified', contentTitle: 'Second post', contentType: 'image' },
        ],
      },
    })
    postUgcGenreReview.mockResolvedValue({ success: false, message: 'The review was not saved.' })
    render(<MemoryRouter initialEntries={['/ugc/admin/genres/review']}><Routes><Route path="/ugc/admin/genres/review" element={<GenreWorkspace />} /></Routes></MemoryRouter>)
    expect(await screen.findByRole('button', { name: /First post/ })).toHaveAttribute('data-selected', 'true')
    fireEvent.click(screen.getByRole('button', { name: 'Approve & next' }))
    expect(await screen.findByText('The review was not saved.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /First post/ })).toHaveAttribute('data-selected', 'true')
    expect(screen.getByText('0 reviewed this session')).toBeInTheDocument()

    postUgcGenreReview.mockClear()
    fireEvent.click(screen.getByRole('button', { name: 'Skip' }))
    expect(screen.getByRole('button', { name: /Second post/ })).toHaveAttribute('data-selected', 'true')
    expect(postUgcGenreReview).not.toHaveBeenCalled()
    expect(screen.getByText('0 reviewed this session')).toBeInTheDocument()
  })

  it('keeps a correction draft on the record that owns it', async () => {
    getUgcGenreWorkspace.mockResolvedValue(workspace)
    getUgcGenreQueue.mockResolvedValue({
      success: true,
      data: {
        items: [
          { attemptId: 'a', classificationId: 'class-1', state: 'classified', contentTitle: 'First post', primaryGenre: 'technology_ai', contentType: 'image' },
          { attemptId: 'b', classificationId: 'class-2', state: 'classified', contentTitle: 'Second post', primaryGenre: 'lifestyle', contentType: 'image' },
        ],
      },
    })
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    render(<MemoryRouter initialEntries={['/ugc/admin/genres/review']}><Routes><Route path="/ugc/admin/genres/review" element={<GenreWorkspace />} /></Routes></MemoryRouter>)
    expect(await screen.findByRole('button', { name: /First post/ })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Correct genre' }))
    fireEvent.change(screen.getByLabelText('Content title'), { target: { value: 'Draft title' } })
    fireEvent.click(screen.getByRole('button', { name: /Second post/ }))
    expect(confirm).toHaveBeenCalled()
    expect(screen.getByRole('button', { name: /First post/ })).toHaveAttribute('data-selected', 'true')
    expect(screen.getByLabelText('Content title')).toHaveValue('Draft title')
    confirm.mockReturnValue(true)
    fireEvent.click(screen.getByRole('button', { name: /Second post/ }))
    expect(screen.getByRole('button', { name: /Second post/ })).toHaveAttribute('data-selected', 'true')
    expect(screen.queryByLabelText('Content title')).not.toBeInTheDocument()
    confirm.mockRestore()
  })

  it('keeps a long review queue bounded and reveals stored execution status only when Processing monitor is opened', async () => {
    const posts = Array.from({ length: 41 }, (_, index) => ({
      attemptId: `review-${index}`,
      classificationId: `class-${index}`,
      state: 'classified',
      contentTitle: `Review post ${index}`,
      contentType: 'image',
      platform: 'instagram',
    }))
    posts.push(
      { attemptId: 'queued-1', state: 'queued', contentTitle: 'Still queued', contentType: 'reel', platform: 'instagram', createdAt: '2026-12-04T14:00:00.000Z', updatedAt: '2026-12-04T14:00:00.000Z' },
      { attemptId: 'failed-1', state: 'provider_failed', contentTitle: 'Failed reel', contentType: 'reel', platform: 'instagram', attemptCount: 1, updatedAt: '2026-12-04T14:10:00.000Z', error: { code: 'provider_timeout', message: 'The status request timed out.', retryable: false } },
    )
    getUgcGenreWorkspace.mockResolvedValue(workspace)
    getUgcGenreQueue.mockResolvedValue({ success: true, data: { geminiEnabled: false, liveInference: 'disabled', limit: 200, awaitingQueue: 4, items: posts } })
    const fetchSpy = vi.fn()
    vi.stubGlobal('fetch', fetchSpy)
    render(<MemoryRouter initialEntries={['/ugc/admin/genres/review']}><Routes><Route path="/ugc/admin/genres/review" element={<GenreWorkspace />} /></Routes></MemoryRouter>)
    const queue = await screen.findByRole('region', { name: 'Content queue' })
    expect(await within(queue).findByText('Review post 40')).toBeInTheDocument()
    expect(queue.querySelector('ul.ugc-genre-queue-list')).toBeTruthy()
    expect(within(queue).queryByText('Still queued')).not.toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Processing control center' })).not.toBeInTheDocument()
    expect(screen.queryByText(/do not have a classification attempt yet/)).not.toBeInTheDocument()
    const monitorToggle = screen.getByRole('button', { name: /Processing monitor/i })
    expect(monitorToggle).toHaveTextContent('1 failed')
    expect(monitorToggle).toHaveAttribute('aria-expanded', 'false')

    fireEvent.click(monitorToggle)
    const monitor = await screen.findByRole('region', { name: 'Processing control center' })
    expect(monitorToggle).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByText(/4 stored historical posts do not have a classification attempt yet/)).toBeInTheDocument()
    expect(queue.compareDocumentPosition(monitor) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(await within(monitor).findByText('Execution idle')).toBeInTheDocument()
    expect(within(monitor).getByText('Internal processing history is unavailable.')).toBeInTheDocument()
    fireEvent.click(within(monitor).getByRole('button', { name: 'Filter by Failed' }))
    expect(within(monitor).getAllByText('Failed reel').length).toBeGreaterThan(0)
    fireEvent.click(within(monitor).getByRole('tab', { name: 'Diagnostics' }))
    expect(within(monitor).getByRole('tabpanel', { name: 'Diagnostics' })).toHaveTextContent('provider_timeout')
    expect(fetchSpy).not.toHaveBeenCalled()
    vi.unstubAllGlobals()
  })

  it('reveals closed-gate warnings inside Processing monitor and shows none when running', async () => {
    getUgcGenreWorkspace.mockResolvedValue(workspace)
    getUgcGenreQueue.mockResolvedValue({
      success: true,
      data: {
        items: [{ attemptId: 'queued-1', state: 'queued', contentTitle: 'Still queued', contentType: 'reel', platform: 'instagram', queue: { attempts: 2, lastCode: 'media_handoff_capture_failed', nextAt: '2026-12-05T05:00:00.000Z' } }],
        pipeline: {
          running: false,
          blocking: { id: 'flags', code: 'media_download_disabled', message: 'Video download is switched off (UGC_MEDIA_DOWNLOAD_ENABLED is not true).' },
          gates: [
            { id: 'dispatcher', label: 'Dispatcher and production approval', state: 'open', message: null },
            { id: 'flags', label: 'Classification and video download switches', state: 'blocked', message: 'Video download is switched off (UGC_MEDIA_DOWNLOAD_ENABLED is not true).' },
          ],
        },
      },
    })
    const { unmount } = render(<MemoryRouter initialEntries={['/ugc/admin/genres/review']}><Routes><Route path="/ugc/admin/genres/review" element={<GenreWorkspace />} /></Routes></MemoryRouter>)
    await screen.findByRole('heading', { name: /Human review/i })
    expect(screen.queryByRole('status', { name: 'Classification pipeline status' })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /Processing monitor/i }))
    const notice = await screen.findByRole('status', { name: 'Classification pipeline status' })
    expect(within(notice).getByText('Queued posts are not being classified')).toBeInTheDocument()
    expect(within(notice).getAllByText(/UGC_MEDIA_DOWNLOAD_ENABLED/).length).toBeGreaterThan(0)
    expect(within(notice).getByText('Open')).toBeInTheDocument()
    unmount()

    getUgcGenreQueue.mockResolvedValue({ success: true, data: { items: [{ attemptId: 'q', state: 'queued', contentTitle: 'Waiting', contentType: 'reel', platform: 'instagram' }], pipeline: { running: true, blocking: null, gates: [] } } })
    render(<MemoryRouter initialEntries={['/ugc/admin/genres/review']}><Routes><Route path="/ugc/admin/genres/review" element={<GenreWorkspace />} /></Routes></MemoryRouter>)
    fireEvent.click(await screen.findByRole('button', { name: /Processing monitor/i }))
    await screen.findByRole('region', { name: 'Processing control center' })
    expect(screen.queryByRole('status', { name: 'Classification pipeline status' })).not.toBeInTheDocument()
  })

  it('supports top toolbar filtering with single-month publication calendar, creator, platform, genre, status, and reset', async () => {
    getUgcGenreWorkspace.mockResolvedValue({
      ...workspace,
      data: {
        ...workspace.data,
        eligible: 12,
        newPosts: 4,
        pending: 2,
        queued: 5,
        reviewRequired: 3,
        failed: 1,
        sample: { content: 12, newPosts: 4, classified: 6, unclassified: 1, pending: 2, queued: 5, failed: 1, reviewRequired: 3 },
      },
    })
    getUgcGenreQueue.mockResolvedValue({ success: true, data: { items: [] } })
    getUgcGenreDiscovery.mockResolvedValue({ success: true, data: { influencers: [] } })

    render(<MemoryRouter initialEntries={['/ugc/admin/genres']}><Routes><Route path="/ugc/admin/genres" element={<GenreWorkspace />} /></Routes></MemoryRouter>)
    const kpiBar = await screen.findByRole('region', { name: 'Classification coverage' })
    expect(within(kpiBar).getByText('New posts')).toBeInTheDocument()
    expect(within(kpiBar).getByText('4')).toBeInTheDocument()
    expect(within(kpiBar).getByText('Queued')).toBeInTheDocument()
    expect(within(kpiBar).getByText('5')).toBeInTheDocument()
    expect(within(kpiBar).getByText('Classified')).toBeInTheDocument()
    expect(within(kpiBar).getByText('6')).toBeInTheDocument()
    expect(within(kpiBar).getByText('Total in view')).toBeInTheDocument()
    expect(within(kpiBar).getByText('12')).toBeInTheDocument()

    // Failed bar appears when supported & non-zero in data contract
    const overview = screen.getByRole('region', { name: 'Classification overview' })
    expect(within(overview).getByText('Failed')).toBeInTheDocument()

    // Single-month calendar popover opens cleanly with single date & range shortcuts
    const dateBtn = screen.getByRole('button', { name: 'Date range' })
    expect(dateBtn).toHaveTextContent('All time')
    fireEvent.click(dateBtn)
    const calPop = screen.getByRole('dialog', { name: 'Publication date range' })
    expect(within(calPop).getByRole('button', { name: 'Today' })).toBeInTheDocument()
    expect(within(calPop).getByRole('button', { name: 'Last 7 days' })).toBeInTheDocument()
    expect(within(calPop).getByRole('button', { name: 'Last 30 days' })).toBeInTheDocument()

    // Navigate previous month and select single date + apply
    fireEvent.click(within(calPop).getByRole('button', { name: 'Previous month' }))
    const dayButtons = calPop.querySelectorAll('.ugc-genre-cal-day:not(.is-outside)')
    const pickedDay = dayButtons[4].getAttribute('data-date')
    fireEvent.click(dayButtons[4])
    fireEvent.click(within(calPop).getByRole('button', { name: 'Apply' }))

    expect(getUgcGenreWorkspace).toHaveBeenLastCalledWith(expect.objectContaining({
      publishedFrom: expect.any(String),
      publishedTo: expect.any(String),
    }))
    expect(getUgcGenreDiscovery).toHaveBeenLastCalledWith(expect.objectContaining({
      publishedFrom: expect.any(String),
      publishedTo: expect.any(String),
    }))
    expect(pickedDay).toBeTruthy()

    // Primary dropdowns: Creator, Platform, Genre, Status
    fireEvent.change(screen.getByLabelText('Creator'), { target: { value: 'creator-1' } })
    fireEvent.change(screen.getByLabelText('Platform'), { target: { value: 'instagram' } })
    fireEvent.change(screen.getByLabelText('Genre'), { target: { value: 'technology_ai' } })
    fireEvent.change(screen.getByLabelText('Classification status'), { target: { value: 'classified' } })
    fireEvent.click(screen.getAllByRole('button', { name: 'Apply filters' })[0])

    expect(getUgcGenreWorkspace).toHaveBeenLastCalledWith(expect.objectContaining({
      creatorId: 'creator-1',
      platform: 'instagram',
      genre: 'technology_ai',
      status: 'classified',
    }))
    expect(getUgcGenreDiscovery).toHaveBeenLastCalledWith(expect.objectContaining({
      creatorId: 'creator-1',
      platform: 'instagram',
      genre: 'technology_ai',
      status: 'classified',
    }))

    // Reset clears all filters back to All time
    fireEvent.click(screen.getByRole('button', { name: 'Reset' }))
    expect(screen.getByRole('button', { name: 'Date range' })).toHaveTextContent('All time')
  })

  it('caps visible genre distribution rows initially and allows expanding all genres', async () => {
    const manyGenres = [
      ['education_learning', 'Education and Learning', 10],
      ['technology_ai', 'Technology and AI', 8],
      ['career_placements', 'Career and Placements', 7],
      ['business_finance', 'Business and Finance', 6],
      ['lifestyle', 'Lifestyle', 5],
      ['fitness_wellness', 'Fitness and Wellness', 4],
      ['food_cooking', 'Food and Cooking', 3],
      ['travel', 'Travel', 2],
      ['gaming', 'Gaming', 1],
    ].map(([genre, name, count]) => ({ genre, name, count }))

    getUgcGenreWorkspace.mockResolvedValue({
      ...workspace,
      data: {
        ...workspace.data,
        eligible: 46,
        sample: { content: 46, classified: 46, unclassified: 0, pending: 0, reviewRequired: 0 },
        distribution: manyGenres,
      },
    })
    getUgcGenreQueue.mockResolvedValue({ success: true, data: { items: [] } })

    render(<MemoryRouter><GenreWorkspace /></MemoryRouter>)
    const dist = await screen.findByRole('region', { name: 'Genre distribution' })
    expect(within(dist).getByText('Education and Learning')).toBeInTheDocument()
    expect(within(dist).queryByText('Gaming')).not.toBeInTheDocument()
    fireEvent.click(within(dist).getByRole('button', { name: 'Show all (9)' }))
    expect(within(dist).getByText('Gaming')).toBeInTheDocument()
  })

  it('preserves review state, returns focus on Close monitor, and only polls status while monitor is expanded', async () => {
    getUgcGenreWorkspace.mockResolvedValue(workspace)
    getUgcGenreQueue.mockResolvedValue({
      success: true,
      data: {
        items: [
          {
            attemptId: 'att-1',
            classificationId: 'cls-1',
            state: 'review_required',
            primaryGenre: 'technology_ai',
            contentTitle: 'First study tip',
            contentType: 'reel',
            platform: 'instagram',
            confidenceIndicator: 'low',
          },
          {
            attemptId: 'att-2',
            classificationId: 'cls-2',
            state: 'review_required',
            primaryGenre: 'education_learning',
            contentTitle: 'Second campus guide',
            contentType: 'reel',
            platform: 'instagram',
            confidenceIndicator: 'medium',
          },
          {
            attemptId: 'att-q',
            state: 'queued',
            contentTitle: 'Queued item',
            contentType: 'reel',
            platform: 'instagram',
          },
        ],
      },
    })

    render(
      <MemoryRouter initialEntries={['/ugc/admin/genres/review']}>
        <Routes>
          <Route path="/ugc/admin/genres/review" element={<GenreWorkspace />} />
        </Routes>
      </MemoryRouter>,
    )

    await screen.findByText('Second campus guide')
    const queueCallsAfterLoad = getUgcGenreQueue.mock.calls.length

    vi.useFakeTimers()
    try {
      await act(async () => {
        await vi.advanceTimersByTimeAsync(10000)
      })
      expect(getUgcGenreQueue.mock.calls.length).toBe(queueCallsAfterLoad)

      const search = screen.getByLabelText('Search loaded posts')
      fireEvent.change(search, { target: { value: 'Second' } })
      fireEvent.click(screen.getByRole('button', { name: /Second campus guide/ }))
      const noteInput = screen.getByLabelText('Review note')
      fireEvent.change(noteInput, { target: { value: 'Keep my note across toggle' } })

      const trigger = screen.getByRole('button', { name: /Processing monitor/i })
      expect(trigger).toHaveTextContent('Idle')
      await act(async () => {
        fireEvent.click(trigger)
        await vi.advanceTimersByTimeAsync(0)
      })
      expect(screen.getByRole('region', { name: 'Processing control center' })).toBeInTheDocument()
      const afterOpenCalls = getUgcGenreQueue.mock.calls.length
      expect(afterOpenCalls).toBeGreaterThan(queueCallsAfterLoad)

      await act(async () => {
        await vi.advanceTimersByTimeAsync(4500)
      })
      expect(getUgcGenreQueue.mock.calls.length).toBeGreaterThan(afterOpenCalls)

      const closeBtn = screen.getByRole('button', { name: 'Close monitor' })
      fireEvent.click(closeBtn)
      expect(screen.queryByRole('region', { name: 'Processing control center' })).not.toBeInTheDocument()
      expect(trigger).toHaveAttribute('aria-expanded', 'false')
      expect(document.activeElement).toBe(trigger)
      expect(screen.getByLabelText('Search loaded posts')).toHaveValue('Second')
      expect(screen.getByRole('button', { name: /Second campus guide/ })).toHaveAttribute('data-selected', 'true')
      expect(screen.getByLabelText('Review note')).toHaveValue('Keep my note across toggle')
    } finally {
      vi.useRealTimers()
    }
  })
})
