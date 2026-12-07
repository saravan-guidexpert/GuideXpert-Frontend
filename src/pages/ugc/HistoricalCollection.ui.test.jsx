import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import HistoricalCollection from './HistoricalCollection'

const getUgcHistoricalCollection = vi.fn()
const prepareUgcHistoricalCollection = vi.fn()
const approveUgcHistoricalCollection = vi.fn()
const cancelUgcHistoricalCollection = vi.fn()

vi.mock('../../utils/adminApi', () => ({
  getUgcHistoricalCollection: (...args) => getUgcHistoricalCollection(...args),
  prepareUgcHistoricalCollection: (...args) => prepareUgcHistoricalCollection(...args),
  approveUgcHistoricalCollection: (...args) => approveUgcHistoricalCollection(...args),
  cancelUgcHistoricalCollection: (...args) => cancelUgcHistoricalCollection(...args),
}))

const estimate = {
  scopeItems: 250,
  batches: 3,
  batchItems: 100,
  alreadyCollected: 0,
  estimatedUsd: 0.0987,
  maxPostsCeiling: 5000,
  scopeCappedByCeiling: false,
}

const base = {
  id: 'h1',
  providerReportedPosts: 250,
  estimate,
  authorization: null,
  spend: { currentUsd: 0, unresolvedUsd: 0, basis: 'Informational. Provider-reported charges for finished batches.' },
  progress: { retrieved: 0, stored: 0, newlyStored: 0, previouslyExisting: 0, duplicates: 0, failed: 0, collaboratorContent: 0, estimatedRemaining: 250 },
  coverage: { state: 'in_progress', message: '0 public posts stored so far. The provider\'s feed has not ended.' },
  checkpoint: null,
  classification: { state: 'not_requested', message: 'Collected posts are stored without classification. Classify them later from the genre screen.' },
}

function serve(collection, extra = {}) {
  getUgcHistoricalCollection.mockResolvedValue({ success: true, data: { activated: true, verified: true, collection, ...extra } })
}

describe('historical collection panel', () => {
  afterEach(() => {
    cleanup()
    getUgcHistoricalCollection.mockReset()
    prepareUgcHistoricalCollection.mockReset()
    approveUgcHistoricalCollection.mockReset()
    cancelUgcHistoricalCollection.mockReset()
    vi.restoreAllMocks()
  })

  it('explains the option and waits for an explicit estimate request', async () => {
    serve(null)
    render(<HistoricalCollection accountId="a1" variant="wizard" />)
    expect(await screen.findByRole('button', { name: 'Prepare collection' })).toBeEnabled()
    expect(screen.getByText(/not only the latest five/)).toBeInTheDocument()
    expect(prepareUgcHistoricalCollection).not.toHaveBeenCalled()
    expect(approveUgcHistoricalCollection).not.toHaveBeenCalled()
  })

  it('shows the reported count, scope and cost for information, asks no amount and requires confirmation', async () => {
    serve({ ...base, status: 'awaiting_cost_approval' })
    approveUgcHistoricalCollection.mockResolvedValue({ success: true, data: {} })
    render(<HistoricalCollection accountId="a1" variant="wizard" />)
    expect(await screen.findByText('Provider-reported total posts')).toBeInTheDocument()
    expect(screen.getByText('250', { selector: 'dd' })).toBeInTheDocument()
    expect(screen.getByText(/250 posts in up to 3 batches of 100/)).toBeInTheDocument()
    expect(screen.getByText(/\$0\.0987/)).toBeInTheDocument()
    expect(screen.getByText(/does not limit the collection/)).toBeInTheDocument()
    expect(screen.queryByLabelText(/authorized expenditure/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/free credit|authorize|budget|spend cap/i)).not.toBeInTheDocument()
    expect(screen.queryByRole('spinbutton')).not.toBeInTheDocument()
    const start = screen.getByRole('button', { name: 'Start collection' })
    expect(start).toBeDisabled()
    fireEvent.click(screen.getByRole('checkbox', { name: /I confirm collecting up to 250 public posts/ }))
    expect(start).toBeEnabled()
    fireEvent.click(start)
    await waitFor(() => expect(approveUgcHistoricalCollection).toHaveBeenCalledWith('a1', {
      confirmed: true,
      classifyAfterCollection: false,
    }))
  })

  it('shows discovery progress and queue counts with an unknown archive total', async () => {
    const discovery = {
      ...base,
      status: 'queued',
      providerReportedPosts: null,
      estimate: { ...estimate, mode: 'discovery', scopeItems: null, batches: null, estimatedUsd: null },
      progress: { ...base.progress, stored: 12, estimatedRemaining: null },
    }
    serve(discovery, { classificationMonitor: { available: true, queued: 7, classified: 5, eligible: 12, failed: 0 } })
    const view = render(<HistoricalCollection accountId="a1" variant="detail" />)
    expect(await screen.findByRole('heading', { name: 'Collecting' })).toBeInTheDocument()
    expect(screen.getByText('Total available posts').nextElementSibling).toHaveTextContent('Unknown')
    expect(screen.getByText('Stored').nextElementSibling).toHaveTextContent('12')
    expect(screen.getByText('Queued').nextElementSibling).toHaveTextContent('7')
    expect(screen.getByRole('img', { name: 'Coverage percentage unavailable' })).toHaveClass('is-busy')
    expect(screen.queryByText(/100%/)).not.toBeInTheDocument()
    view.unmount()

    serve({ ...discovery, status: 'partially_completed', exhausted: true })
    render(<HistoricalCollection accountId="a1" variant="detail" />)
    expect(await screen.findByRole('heading', { name: 'Feed exhausted' })).toBeInTheDocument()
    expect(screen.queryByText('Completed')).not.toBeInTheDocument()
  })

  it('lets the administrator choose to classify the collected posts and sends that choice only', async () => {
    serve({ ...base, status: 'awaiting_cost_approval' })
    approveUgcHistoricalCollection.mockResolvedValue({ success: true, data: {} })
    render(<HistoricalCollection accountId="a1" variant="wizard" />)
    const store = await screen.findByRole('radio', { name: /Store the posts only/ })
    const classify = screen.getByRole('radio', { name: /Classify the collected posts automatically/ })
    expect(store).toBeChecked()
    fireEvent.click(classify)
    fireEvent.click(screen.getByRole('checkbox', { name: /I confirm collecting/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Start collection' }))
    await waitFor(() => expect(approveUgcHistoricalCollection).toHaveBeenCalledWith('a1', {
      confirmed: true,
      classifyAfterCollection: true,
    }))
  })

  it('reports progress without a fake completion and offers a cancellation that keeps stored posts', async () => {
    serve({
      ...base,
      status: 'collecting',
      authorization: { maxItems: 300, approvedAt: '2026-12-04T09:00:00.000Z' },
      spend: { currentUsd: 0.0313, unresolvedUsd: 0, basis: 'Informational. Provider-reported charges for finished batches.' },
      progress: { retrieved: 100, stored: 100, newlyStored: 98, previouslyExisting: 2, duplicates: 0, failed: 0, collaboratorContent: 3, estimatedRemaining: 150 },
      coverage: { state: 'in_progress', message: '100 public posts stored so far. The provider\'s feed has not ended.' },
      checkpoint: { savedAt: '2026-12-04T10:00:00.000Z', oldestPublishedAt: '2026-08-25T12:00:00.000Z' },
    })
    cancelUgcHistoricalCollection.mockResolvedValue({ success: true, data: {} })
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    render(<HistoricalCollection accountId="a1" variant="detail" />)
    expect(await screen.findByText('Collecting')).toBeInTheDocument()
    expect(screen.getByText('Live monitoring')).toBeInTheDocument()
    expect(screen.getByText(/checks again every 5 seconds/)).toBeInTheDocument()
    expect(screen.getByText('Requested').nextElementSibling).toHaveTextContent('250')
    expect(screen.getByText('Stored').nextElementSibling).toHaveTextContent('100')
    expect(screen.getByText('Newly stored').nextElementSibling).toHaveTextContent('98')
    expect(screen.getByText('Remaining').nextElementSibling).toHaveTextContent('150')
    expect(screen.getByText('Previously existing').nextSibling).toHaveTextContent('2')
    expect(screen.getByText('Reported charges').nextSibling).toHaveTextContent('$0.0313')
    expect(screen.getByText(/Cost never limits or stops a collection/)).toBeInTheDocument()
    expect(screen.queryByText(/remaining authorized budget/i)).not.toBeInTheDocument()
    expect(screen.getByText(/feed has not ended/)).toBeInTheDocument()
    expect(screen.queryByText('100%')).not.toBeInTheDocument()
    expect(screen.getByText(/Collected posts are stored without classification/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Cancel collection' }))
    await waitFor(() => expect(cancelUgcHistoricalCollection).toHaveBeenCalledWith('a1'))
  })

  it('explains a feed that ended short of the reported count instead of claiming completion', async () => {
    serve({
      ...base,
      status: 'completed',
      exhausted: true,
      stopReason: 'feed_exhausted',
      authorization: { maxItems: 300, approvedAt: '2026-12-04T09:00:00.000Z' },
      progress: { ...base.progress, stored: 230, newlyStored: 230, estimatedRemaining: 0 },
      coverage: { state: 'exhausted_fewer_than_reported', message: 'The provider\'s feed ended after 230 public posts, 20 fewer than the reported 250.' },
    })
    render(<HistoricalCollection accountId="a1" variant="detail" />)
    expect(await screen.findByText(/20 fewer than the reported 250/)).toBeInTheDocument()
    expect(screen.getByText('Completed')).toBeInTheDocument()
    expect(screen.getByText(/Last updated/)).toBeInTheDocument()
    expect(screen.queryByText('Live monitoring')).not.toBeInTheDocument()
    expect(screen.queryByText('The background is idle.')).not.toBeInTheDocument()
    expect(screen.getByText(/end of the feed/)).toBeInTheDocument()
    expect(screen.getByText('Remaining').nextElementSibling).toHaveTextContent('—')
  })

  it('shows a stored collection when a new request cannot be started', async () => {
    getUgcHistoricalCollection.mockResolvedValue({
      success: true,
      data: {
        activated: false,
        activation: { message: 'Nothing was requested.' },
        verified: true,
        collection: {
          ...base,
          status: 'completed',
          providerReportedPosts: 34,
          exhausted: true,
          stopReason: 'feed_exhausted',
          progress: { ...base.progress, stored: 33, newlyStored: 33 },
          coverage: { message: 'The provider\'s feed ended after 33 public posts.' },
        },
      },
    })
    render(<HistoricalCollection accountId="a1" variant="detail" />)
    expect(await screen.findByText('A new collection cannot be requested on this server.')).toBeInTheDocument()
    expect(screen.getByText('Completed')).toBeInTheDocument()
    expect(screen.getByText('Requested').nextElementSibling).toHaveTextContent('34')
    expect(screen.getByText('Stored').nextElementSibling).toHaveTextContent('33')
    expect(screen.queryByText(/Nothing was requested/)).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Prepare collection' })).not.toBeInTheDocument()
  })

  it('says so when the server has not activated the feature', async () => {
    getUgcHistoricalCollection.mockResolvedValue({ success: true, data: { activated: false, activation: { message: 'Not enabled.' }, verified: true, collection: null } })
    render(<HistoricalCollection accountId="a1" variant="wizard" />)
    expect(await screen.findByText(/not activated on this server/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Prepare collection' })).not.toBeInTheDocument()
  })
  it('describes a collection an earlier spending limit stopped without a budget bar', async () => {
    serve({
      ...base,
      status: 'budget_exhausted',
      stopReason: 'budget_exhausted',
      progress: { ...base.progress, stored: 120, newlyStored: 120, estimatedRemaining: 130 },
    })
    render(<HistoricalCollection accountId="a1" variant="detail" />)
    expect(await screen.findByText('Stopped (earlier limit)')).toBeInTheDocument()
    expect(screen.getByText(/no longer applies/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Prepare collection to resume' })).toBeEnabled()
  })

  it('shows unresolved provider cost for information', async () => {
    serve({
      ...base,
      status: 'collecting',
      spend: { currentUsd: 0.02, unresolvedUsd: 0.0123, basis: 'Informational. Provider-reported charges for finished batches.' },
    })
    render(<HistoricalCollection accountId="a1" variant="detail" />)
    expect(await screen.findByText('Unresolved')).toBeInTheDocument()
    expect(screen.getByText('Unresolved').nextSibling).toHaveTextContent('$0.0123')
  })
})
