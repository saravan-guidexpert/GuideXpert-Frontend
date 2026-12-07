import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'

// Charts are stubbed so a fixture never needs layout. The page still renders its own wrapper and metric selector.
vi.mock('recharts', () => {
  const Pass = ({ children }) => <div>{children}</div>
  return {
    ResponsiveContainer: Pass,
    LineChart: Pass,
    Line: () => null,
    XAxis: () => null,
    YAxis: () => null,
    Tooltip: () => null,
    CartesianGrid: () => null,
  }
})

// Isolated stored fixtures only. Nothing here can reach a provider, a model or the network.
vi.mock('../../../utils/adminApi', async () => {
  const { scenarioResponse } = await import('./contentIntelligence/contentFixtures.js')
  return {
    getUgcAnalyticsContent: vi.fn(async (contentId) => {
      if (contentId === 'error') return { success: false, status: 500, message: 'The content analytics could not be loaded.' }
      return { success: true, data: scenarioResponse(contentId).detail }
    }),
    getUgcContentPerformance: vi.fn(async (contentId) => ({ success: true, data: scenarioResponse(contentId).performance })),
  }
})

import UgcContentAnalyticsPage from './ContentPage'
import { getUgcAnalyticsContent, getUgcContentPerformance } from '../../../utils/adminApi'

function renderScenario(name) {
  return render(
    <MemoryRouter initialEntries={[`/ugc/admin/content/${name}`]}>
      <Routes>
        <Route path="/ugc/admin/content/:contentId" element={<UgcContentAnalyticsPage />} />
      </Routes>
    </MemoryRouter>
  )
}

async function ready(name) {
  renderScenario(name)
  await screen.findByRole('heading', { level: 2, name: 'Content intelligence' })
  // The hero title only exists once the detail response has been applied.
  await screen.findByLabelText('Content overview')
}

beforeEach(() => {
  Object.assign(navigator, { clipboard: { writeText: vi.fn(async () => undefined) } })
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('Content intelligence page', () => {
  it('leads with the media, the AI title, humanized labels and compact exact metrics', async () => {
    await ready('reel-single')
    const hero = screen.getByLabelText('Content overview')
    expect(within(hero).getByRole('heading', { level: 2, name: 'People Handling Seedlings in a Rice Paddy' })).toBeInTheDocument()
    expect(within(hero).getByText(/AI-generated title/)).toBeInTheDocument()
    expect(within(hero).getByText('268.5K')).toBeInTheDocument()
    expect(within(hero).getByText('268,499 exact')).toBeInTheDocument()
    expect(within(hero).getByText('7.76M')).toBeInTheDocument()
    expect(within(hero).getByText('Lifestyle')).toBeInTheDocument()
    expect(within(hero).getByText('Not yet reviewed')).toBeInTheDocument()
    expect(within(hero).queryByText(/review_required|not_reviewed|college_campus/)).not.toBeInTheDocument()
    expect(within(hero).getByRole('img', { name: /preview/i, hidden: true })).toHaveAttribute('src', expect.stringContaining('fixture-reel'))
    expect(within(hero).getByRole('button', { name: /Copy original link/ })).toBeInTheDocument()
    expect(within(hero).getAllByRole('link', { name: /Watch reel/ }).length).toBeGreaterThan(0)
  })

  it('keeps the same data requests as before the redesign', async () => {
    await ready('reel-single')
    expect(getUgcAnalyticsContent).toHaveBeenCalledTimes(1)
    expect(getUgcContentPerformance).toHaveBeenCalledTimes(1)
  })

  it('shows a compact snapshot and no empty chart for one observation', async () => {
    await ready('reel-single')
    const history = screen.getByRole('region', { name: 'Observation history' })
    expect(within(history).getByText(/Historical growth requires additional observations/)).toBeInTheDocument()
    expect(within(history).getByText('Momentum unavailable')).toBeInTheDocument()
    expect(within(history).getByText(/Additional observations are required to measure changes over time/)).toBeInTheDocument()
    expect(within(history).getByText('268,499')).toBeInTheDocument()
    expect(screen.queryByRole('img', { name: /across \d+ stored observations/ })).not.toBeInTheDocument()
  })

  it('draws one chart with a metric selector for several observations', async () => {
    await ready('reel-multi')
    const history = screen.getByRole('region', { name: 'Observation history' })
    const chart = within(history).getByRole('img', { name: /Likes across 6 stored observations/ })
    expect(chart).toBeInTheDocument()
    expect(within(history).getAllByRole('img')).toHaveLength(1)
    const comments = within(history).getByRole('button', { name: 'Comments' })
    expect(comments).toHaveAttribute('aria-pressed', 'false')
    fireEvent.click(comments)
    expect(comments).toHaveAttribute('aria-pressed', 'true')
    expect(within(history).getByRole('img', { name: /Comments across 6 stored observations/ })).toBeInTheDocument()
  })

  it('says so, without a chart, when no observation is stored', async () => {
    await ready('no-observations')
    const history = screen.getByRole('region', { name: 'Observation history' })
    expect(within(history).getByText(/No stored observations are available/)).toBeInTheDocument()
    expect(within(history).queryByRole('img')).not.toBeInTheDocument()
    // Missing values are never turned into zero.
    expect(within(screen.getByLabelText('Content overview')).queryByText(/^0$/)).not.toBeInTheDocument()
  })

  it('withholds YouTube history and derived engagement instead of applying Instagram rules', async () => {
    await ready('youtube')
    const history = screen.getByRole('region', { name: 'Observation history' })
    expect(within(history).getByText(/withheld for YouTube/i)).toBeInTheDocument()
    expect(within(history).queryByRole('img')).not.toBeInTheDocument()
    expect(within(screen.getByLabelText('Content overview')).getByText('Withheld')).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Related content' })).toHaveTextContent(/YouTube|not available|disabled/i)
  })

  it('shows a compact, honest placeholder when no thumbnail is stored', async () => {
    await ready('no-thumbnail')
    const hero = screen.getByLabelText('Content overview')
    expect(within(hero).getByText('No stored preview')).toBeInTheDocument()
    expect(within(hero).queryByRole('img', { name: /preview/i, hidden: true })).not.toBeInTheDocument()
  })

  it('says an expired thumbnail expired', async () => {
    await ready('expired-thumbnail')
    expect(within(screen.getByLabelText('Content overview')).getByText('Stored preview expired')).toBeInTheDocument()
  })

  it('does not invent a classification for unclassified content', async () => {
    await ready('unclassified')
    const hero = screen.getByLabelText('Content overview')
    expect(within(hero).getByText('Not classified')).toBeInTheDocument()
    expect(within(hero).queryByText(/AI-generated title/)).not.toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Evidence inspector' })).not.toBeInTheDocument()
    expect(screen.getByText(/queued for video genre classification/)).toBeInTheDocument()
  })

  it('shows a stored secondary genre next to a conflicting explanation and changes nothing', async () => {
    await ready('inconsistent')
    const panel = screen.getByRole('region', { name: 'AI classification' })
    expect(within(panel).getByText('College and Campus Life')).toBeInTheDocument()
    const note = within(panel).getByRole('note')
    expect(note).toHaveTextContent('Stored fields and explanation disagree')
    expect(note).toHaveTextContent(/nothing was changed/)
    expect(within(note).getByRole('link', { name: 'Open genre review' })).toHaveAttribute('href', '/ugc/admin/genres/review')
  })

  it('shows no conflict notice when the stored fields agree', async () => {
    await ready('reel-single')
    expect(screen.queryByText('Stored fields and explanation disagree')).not.toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: 'AI classification' })).getByText('None stored')).toBeInTheDocument()
  })

  it('reports model confidence as an uncalibrated indicator, never a number', async () => {
    await ready('reel-single')
    const inspector = screen.getByRole('region', { name: 'Evidence inspector' })
    expect(within(inspector).getByText('Model-reported confidence')).toBeInTheDocument()
    expect(within(inspector).getByText('High')).toBeInTheDocument()
    expect(within(inspector).getByText('Uncalibrated')).toBeInTheDocument()
    expect(inspector).not.toHaveTextContent(/\d+(\.\d+)?\s?%\s*confiden|confidence:?\s*0\.\d+/i)
  })

  it('says confidence was not reported when it is missing', async () => {
    await ready('no-confidence')
    const inspector = screen.getByRole('region', { name: 'Evidence inspector' })
    expect(inspector).toHaveTextContent(/No model-reported confidence is stored/i)
    expect(inspector).toHaveTextContent('Model-reported confidence: Not stated.')
    expect(within(inspector).queryByText('High')).not.toBeInTheDocument()
    expect(within(inspector).queryByText('Uncalibrated')).not.toBeInTheDocument()
  })

  it('labels each evidence row and separates frames and thumbnails from the whole video', async () => {
    await ready('reel-single')
    const inspector = screen.getByRole('region', { name: 'Evidence inspector' })
    expect(within(inspector).getAllByText('Available').length).toBeGreaterThanOrEqual(4)
    expect(within(inspector).getByText(/Slides apply to carousels/)).toBeInTheDocument()
    expect(inspector).toHaveTextContent(/Sampled video frames do not represent the entire video/)
    expect(inspector).toHaveTextContent(/thumbnail is a preview/i)
  })

  it('marks evidence missing only when the stored record lists it as missing', async () => {
    await ready('metadata-only')
    const inspector = screen.getByRole('region', { name: 'Evidence inspector' })
    expect(within(inspector).getAllByText('Missing').length).toBeGreaterThanOrEqual(1)
    expect(within(inspector).getAllByRole('link', { name: 'Open genre review' }).length).toBeGreaterThan(0)
  })

  it('does not claim evidence coverage when none is stored', async () => {
    await ready('no-coverage')
    const inspector = screen.getByRole('region', { name: 'Evidence inspector' })
    expect(inspector).toHaveTextContent(/Not supplied|Unknown|not recorded/i)
  })

  it('lists one related item with its actions', async () => {
    await ready('reel-single')
    const related = screen.getByRole('region', { name: 'Related content' })
    expect(within(related).getByRole('link', { name: /Open analytics/ })).toHaveAttribute('href', expect.stringMatching(/^\/ugc\/admin\/content\//))
    expect(within(related).queryByRole('button', { name: /Show all/ })).not.toBeInTheDocument()
    expect(related).toHaveTextContent(/not an AI recommendation/i)
  })

  it('collapses many related items and expands them on request', async () => {
    await ready('related-many')
    const related = screen.getByRole('region', { name: 'Related content' })
    expect(within(related).getAllByRole('listitem').length).toBeGreaterThan(0)
    const before = within(related).getAllByRole('link', { name: /Open analytics/ }).length
    expect(before).toBe(4)
    fireEvent.click(within(related).getByRole('button', { name: /Show all 5 related items/ }))
    expect(within(related).getAllByRole('link', { name: /Open analytics/ })).toHaveLength(5)
    fireEvent.click(within(related).getByRole('button', { name: 'Show fewer' }))
    expect(within(related).getAllByRole('link', { name: /Open analytics/ })).toHaveLength(4)
  })

  it('explains an empty related list', async () => {
    await ready('related-none')
    expect(screen.getByRole('region', { name: 'Related content' })).toHaveTextContent('No other Instagram content shares this primary genre yet.')
  })

  it('expands and collapses a long original caption as plain text', async () => {
    await ready('reel-single')
    const caption = screen.getByRole('region', { name: 'Original caption' })
    const toggle = within(caption).getByRole('button', { name: 'Show full caption' })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    fireEvent.click(toggle)
    expect(within(caption).getByRole('button', { name: 'Collapse caption' })).toHaveAttribute('aria-expanded', 'true')
    fireEvent.click(within(caption).getByRole('button', { name: 'Collapse caption' }))
    expect(within(caption).getByRole('button', { name: 'Show full caption' })).toBeInTheDocument()
  })

  it('never renders caption or model text as HTML', async () => {
    await ready('reel-single')
    expect(document.querySelector('.cx script')).toBeNull()
    expect(document.querySelectorAll('.cx img').length).toBeLessThanOrEqual(8)
  })

  it('uses a shortened caption, labelled as such, when there is no stored title', async () => {
    await ready('unclassified')
    expect(within(screen.getByLabelText('Content overview')).getByText(/shortened from the original caption|taken from the original caption/)).toBeInTheDocument()
  })

  it('copies the original link', async () => {
    await ready('reel-single')
    fireEvent.click(within(screen.getByLabelText('Content overview')).getByRole('button', { name: /Copy original link/ }))
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith('https://www.instagram.com/reel/DaxoX5GIIer/')
  })

  it('links back to the account and exposes ownership without inventing identities', async () => {
    await ready('collaborator')
    expect(screen.getByRole('link', { name: /Back to account/ })).toHaveAttribute('href', '/ugc/admin/accounts/6b117a36bd5ca017566d607f')
    const associations = screen.getByRole('region', { name: 'Ownership and associations' })
    expect(associations).toHaveTextContent(/Collaborator|different owner/i)
    expect(associations).toHaveTextContent(/not proof of an official collaboration/i)
  })

  it('keeps technical provenance and methodology collapsed by default', async () => {
    await ready('reel-single')
    const closed = Array.from(document.querySelectorAll('details.cx-panel'))
    expect(closed.length).toBeGreaterThanOrEqual(2)
    closed.forEach((element) => expect(element.open).toBe(false))
  })

  it('shows a skeleton while loading and an actionable error on failure', async () => {
    renderScenario('error')
    expect(screen.getByRole('status')).toHaveTextContent('Loading content analytics')
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('The content analytics could not be loaded.')
    expect(within(alert).getByRole('link', { name: /Back to Content Library/ })).toBeInTheDocument()
    expect(screen.queryByLabelText('Content overview')).not.toBeInTheDocument()
  })
})
