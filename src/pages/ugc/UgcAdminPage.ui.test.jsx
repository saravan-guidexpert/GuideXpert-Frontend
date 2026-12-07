import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { AuthContext } from '../../contexts/AuthContext'

vi.mock('../../utils/adminApi', () => ({
  getUgcStatus: vi.fn(),
  getUgcAnalyticsOverview: vi.fn(),
  listUgcAnalyticsCreators: vi.fn(),
  listUgcContentLibrary: vi.fn(),
}))

import { getUgcAnalyticsOverview, getUgcStatus, listUgcAnalyticsCreators, listUgcContentLibrary } from '../../utils/adminApi'
import UgcWorkspaceLayout from './workspace/UgcWorkspaceLayout'
import UgcOverviewPage from './analytics/OverviewPage'

function renderAt(user, isAuthenticated = true) {
  return render(
    <AuthContext.Provider value={{ user, isAuthenticated, token: isAuthenticated ? 'token' : null }}>
      <MemoryRouter initialEntries={['/ugc/admin']}>
        <Routes>
          <Route path="/ugc/admin" element={<UgcWorkspaceLayout />}>
            <Route index element={<UgcOverviewPage />} />
          </Route>
          <Route path="/ugc/admin/login" element={<h1>UGC login</h1>} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>
  )
}

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('UGC admin shell', () => {
  it('sends an unauthenticated visitor to the admin login', async () => {
    renderAt(null, false)
    expect(await screen.findByRole('heading', { name: 'UGC login' })).toBeInTheDocument()
    expect(getUgcStatus).not.toHaveBeenCalled()
  })

  it('shows an unauthorized state without loading creator data', async () => {
    renderAt({ isSuperAdmin: false, sectionAccess: ['leads'] })
    expect(await screen.findByText('You do not have access to UGC Analytics.')).toBeInTheDocument()
    expect(getUgcStatus).not.toHaveBeenCalled()
  })

  it('shows the disabled module state', async () => {
    getUgcStatus.mockResolvedValue({
      success: true,
      status: 200,
      data: {
        module: 'UGC Analytics',
        enabled: false,
        mode: 'metadata-only',
        classificationAvailable: false,
        liveSyncAvailable: false,
        providers: [],
      },
    })
    renderAt({ isSuperAdmin: false, sectionAccess: ['ugc'] })
    expect(await screen.findByText(/UGC Analytics is disabled/)).toBeInTheDocument()
    expect(screen.queryByText(/followers/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/genre/i)).not.toBeInTheDocument()
  })

  it('shows an empty overview when the module is enabled', async () => {
    getUgcStatus.mockResolvedValue({
      success: true,
      status: 200,
      data: {
        enabled: true,
        mode: 'metadata-only',
        classificationAvailable: false,
        liveSyncAvailable: false,
        providers: [{ name: 'instagram-data-api/instagram-scraper', checked: false }],
      },
    })
    getUgcAnalyticsOverview.mockResolvedValue({
      success: true,
      data: { overview: { activeCreators: 0, instagramAccounts: 0, youtubeAccounts: 0, verifiedAccounts: 0, collectedContent: 0, latestObservedAt: null, audience: { note: 'Followers and subscribers stay on each platform account.' }, coverage: { note: 'Collected content is distinct.', complete: false } } },
    })
    listUgcAnalyticsCreators.mockResolvedValue({ success: true, data: { creators: [] } })
    listUgcContentLibrary.mockResolvedValue({ success: true, data: { content: { items: [] } } })
    renderAt({ isSuperAdmin: false, sectionAccess: ['ugc'] })
    expect(await screen.findByRole('heading', { name: 'Creator intelligence' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Influencers' })).toHaveAttribute('href', '/ugc/admin/influencers')
    expect(screen.queryByRole('link', { name: 'Creators' })).not.toBeInTheDocument()
    expect(await screen.findByText(/No tracked creators match this search/)).toBeInTheDocument()
    expect(screen.queryByText(/genre distribution/i)).not.toBeInTheDocument()
  })

  it('shows an error when the status request fails', async () => {
    getUgcStatus.mockResolvedValue({ success: false, status: 500, message: 'Request failed' })
    renderAt({ isSuperAdmin: true, sectionAccess: [] })
    expect(await screen.findByText('Request failed')).toBeInTheDocument()
  })
})
