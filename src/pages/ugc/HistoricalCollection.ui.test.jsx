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
  fingerprint: 'fp-1',
  scopeItems: 250,
  batches: 3,
  batchItems: 100,
  alreadyCollected: 0,
  estimatedUsd: 0.0987,
  recommendedAuthorizationUsd: 0.13,
  minAuthorizationUsd: 0.01,
  maxAuthorizationUsd: 2,
  maxPostsCeiling: 5000,
  scopeCappedByCeiling: false,
}

const base = {
  id: 'h1',
  providerReportedPosts: 250,
  estimate,
  credit: { remainingUsd: 4.5, availableForCollectionUsd: 3.5, bufferUsd: 1 },
  authorization: null,
  spend: { currentUsd: 0, unresolvedUsd: 0, reservedUsd: 0, remainingAuthorizedUsd: null, basis: 'Provider-reported charges for finished batches.' },
  progress: { retrieved: 0, stored: 0, newlyStored: 0, previouslyExisting: 0, duplicates: 0, failed: 0, collaboratorContent: 0, estimatedRemaining: 250 },
  coverage: { state: 'in_progress', message: '0 public posts stored so far. The provider\'s feed has not ended.' },
  checkpoint: null,
  classification: { message: 'Historical posts are stored first, then queued for video genre classification. The genre screen shows the status. Classification runs under the existing spend caps.' },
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
    expect(await screen.findByRole('button', { name: 'Prepare estimate' })).toBeEnabled()
    expect(screen.getByText(/not only the latest five/)).toBeInTheDocument()
    expect(prepareUgcHistoricalCollection).not.toHaveBeenCalled()
    expect(approveUgcHistoricalCollection).not.toHaveBeenCalled()
  })

  it('shows the reported count, scope, estimate, free credit and requires confirmation before authorizing', async () => {
    serve({ ...base, status: 'awaiting_cost_approval' })
    approveUgcHistoricalCollection.mockResolvedValue({ success: true, data: {} })
    render(<HistoricalCollection accountId="a1" variant="wizard" />)
    expect(await screen.findByText('Provider-reported total posts')).toBeInTheDocument()
    expect(screen.getByText('250', { selector: 'dd' })).toBeInTheDocument()
    expect(screen.getByText(/250 posts in up to 3 batches of 100/)).toBeInTheDocument()
    expect(screen.getByText(/\$0\.0987/)).toBeInTheDocument()
    expect(screen.getByText(/not a quote or a charge/)).toBeInTheDocument()
    expect(screen.getByText(/\$3\.50 usable of \$4\.50 remaining/)).toBeInTheDocument()
    const amount = screen.getByLabelText('Maximum authorized expenditure')
    expect(amount).toHaveValue(0.13)
    const authorize = screen.getByRole('button', { name: 'Authorize collection' })
    expect(authorize).toBeDisabled()
    fireEvent.click(screen.getByRole('checkbox', { name: /I confirm this collection may use up to \$0\.1300/ }))
    expect(authorize).toBeEnabled()
    fireEvent.click(authorize)
    await waitFor(() => expect(approveUgcHistoricalCollection).toHaveBeenCalledWith('a1', {
      confirmed: true,
      maxAuthorizedUsd: 0.13,
      estimateFingerprint: 'fp-1',
      acceptPartial: false,
    }))
  })

  it('needs a separate acknowledgement below the estimate and blocks amounts outside the allowed range', async () => {
    serve({ ...base, status: 'awaiting_cost_approval' })
    render(<HistoricalCollection accountId="a1" variant="wizard" />)
    const amount = await screen.findByLabelText('Maximum authorized expenditure')
    fireEvent.change(amount, { target: { value: '0.05' } })
    fireEvent.click(screen.getByRole('checkbox', { name: /I confirm this collection/ }))
    expect(screen.getByRole('button', { name: 'Authorize collection' })).toBeDisabled()
    fireEvent.click(screen.getByRole('checkbox', { name: /below the estimate/ }))
    expect(screen.getByRole('button', { name: 'Authorize collection' })).toBeEnabled()
    fireEvent.change(amount, { target: { value: '50' } })
    expect(screen.getByRole('button', { name: 'Authorize collection' })).toBeDisabled()
    expect(screen.getByRole('alert')).toHaveTextContent(/between/)
  })

  it('reports progress without a fake completion and offers a cancellation that keeps stored posts', async () => {
    serve({
      ...base,
      status: 'collecting',
      authorization: { maxAuthorizedUsd: 0.13 },
      spend: { currentUsd: 0.0313, unresolvedUsd: 0, reservedUsd: 0.04, remainingAuthorizedUsd: 0.0587, basis: 'Provider-reported charges for finished batches.' },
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
    expect(screen.getByText('Current spend').nextSibling).toHaveTextContent('$0.0313')
    expect(screen.getByText('Remaining authorized budget').nextSibling).toHaveTextContent('$0.0587 of $0.1300')
    expect(screen.getByText(/feed has not ended/)).toBeInTheDocument()
    expect(screen.queryByText('100%')).not.toBeInTheDocument()
    expect(screen.getByText(/Classification counts are not in this response/)).toBeInTheDocument()
    expect(screen.queryByText(/queued for video genre classification/)).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Cancel collection' }))
    await waitFor(() => expect(cancelUgcHistoricalCollection).toHaveBeenCalledWith('a1'))
  })

  it('explains a feed that ended short of the reported count instead of claiming completion', async () => {
    serve({
      ...base,
      status: 'completed',
      exhausted: true,
      stopReason: 'feed_exhausted',
      authorization: { maxAuthorizedUsd: 0.13 },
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
        activation: { message: 'Nothing was requested or authorized.' },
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
    expect(screen.queryByText(/Nothing was requested or authorized/)).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Prepare estimate' })).not.toBeInTheDocument()
  })

  it('says so when the server has not activated the feature', async () => {
    getUgcHistoricalCollection.mockResolvedValue({ success: true, data: { activated: false, activation: { message: 'Not enabled.' }, verified: true, collection: null } })
    render(<HistoricalCollection accountId="a1" variant="wizard" />)
    expect(await screen.findByText(/not activated on this server/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Prepare estimate' })).not.toBeInTheDocument()
  })
})
