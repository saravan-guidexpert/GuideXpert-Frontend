import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { AuthContext } from '../../contexts/AuthContext'

vi.mock('../../utils/adminApi', () => ({
  getUgcStatus: vi.fn(),
  listUgcCreators: vi.fn(),
  createUgcCreator: vi.fn(),
  createUgcCreatorAccount: vi.fn(),
  getUgcCreator: vi.fn(),
  updateUgcCreator: vi.fn(),
  archiveUgcCreator: vi.fn(),
  restoreUgcCreator: vi.fn(),
  updateUgcCreatorAccount: vi.fn(),
  archiveUgcCreatorAccount: vi.fn(),
  restoreUgcCreatorAccount: vi.fn(),
  listUgcAnalyticsCreators: vi.fn(async () => ({ success: true, data: { creators: [] } })),
  getUgcAnalyticsCreator: vi.fn(async () => ({ success: false })),
}))

import {
  archiveUgcCreator,
  createUgcCreator,
  createUgcCreatorAccount,
  getUgcCreator,
  getUgcStatus,
  listUgcCreators,
  restoreUgcCreator,
} from '../../utils/adminApi'
import UgcWorkspaceLayout from './workspace/UgcWorkspaceLayout'
import UgcCreatorsPage from './UgcCreatorsPage'

const enabled = {
  success: true,
  status: 200,
  data: {
    enabled: true,
    mode: 'metadata-only',
    classificationAvailable: false,
    liveSyncAvailable: false,
    providers: [],
  },
}

function renderAt(user, isAuthenticated = true) {
  return render(
    <AuthContext.Provider value={{ user, isAuthenticated, token: isAuthenticated ? 'token' : null }}>
      <MemoryRouter initialEntries={['/ugc/admin/creators']}>
        <Routes>
          <Route path="/ugc/admin" element={<UgcWorkspaceLayout />}>
            <Route path="creators" element={<UgcCreatorsPage />} />
          </Route>
          <Route path="/ugc/admin/login" element={<h1>UGC login</h1>} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>
  )
}

function creator(overrides = {}) {
  return {
    id: 'creator-1',
    displayName: 'Ada',
    organizationName: 'Studio',
    notes: '',
    status: 'active',
    accountCount: 1,
    accounts: [{
      id: 'account-1',
      platform: 'instagram',
      handle: 'ada',
      canonicalProfileUrl: 'https://www.instagram.com/ada/',
      identityStatus: 'pending_verification',
      status: 'active',
      syncStatus: 'never_synced',
    }],
    ...overrides,
  }
}

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('UGC creator management UI', () => {
  it('shows an unauthorized state and does not load creators', async () => {
    renderAt({ isSuperAdmin: false, sectionAccess: ['leads'] })
    expect(await screen.findByText('You do not have access to UGC Analytics.')).toBeInTheDocument()
    expect(listUgcCreators).not.toHaveBeenCalled()
  })

  it('does not load creators while the module is disabled', async () => {
    getUgcStatus.mockResolvedValue({ ...enabled, data: { ...enabled.data, enabled: false } })
    renderAt({ isSuperAdmin: false, sectionAccess: ['ugc'] })
    expect(await screen.findByText(/UGC Analytics is disabled/)).toBeInTheDocument()
    expect(listUgcCreators).not.toHaveBeenCalled()
    expect(screen.queryByText(/followers/i)).not.toBeInTheDocument()
  })

  it('renders the directory and an empty state', async () => {
    getUgcStatus.mockResolvedValue(enabled)
    listUgcCreators.mockResolvedValueOnce({
      success: true,
      data: { creators: [creator()], page: 1, limit: 20, total: 1 },
    })
    renderAt({ isSuperAdmin: false, sectionAccess: ['ugc'] })
    expect(await screen.findByText('Ada')).toBeInTheDocument()
    expect(screen.getByText('Studio')).toBeInTheDocument()
    expect(screen.getByText('Pending verification')).toBeInTheDocument()
    expect(screen.queryByText(/followers/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/genre distribution/i)).not.toBeInTheDocument()

    listUgcCreators.mockResolvedValueOnce({
      success: true,
      data: { creators: [], page: 1, limit: 20, total: 0 },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Search' }))
    expect(await screen.findByText('No creators match this view.')).toBeInTheDocument()
  })

  it('validates the add form and reports a partial account-link failure', async () => {
    getUgcStatus.mockResolvedValue(enabled)
    listUgcCreators.mockResolvedValue({ success: true, data: { creators: [], page: 1, limit: 20, total: 0 } })
    renderAt({ isSuperAdmin: false, sectionAccess: ['ugc'] })
    fireEvent.click(await screen.findByRole('button', { name: 'Add creator' }))
    fireEvent.click(screen.getByRole('button', { name: 'Save creator' }))
    expect(await screen.findByText('Display name is required.')).toBeInTheDocument()
    expect(createUgcCreator).not.toHaveBeenCalled()

    fireEvent.change(screen.getByLabelText('Display name'), { target: { value: 'Ada' } })
    fireEvent.change(screen.getByLabelText('Instagram profile URL'), { target: { value: 'https://www.instagram.com/ada/' } })
    createUgcCreator.mockResolvedValue({ success: true, data: { creator: creator({ accounts: [], accountCount: 0 }) } })
    createUgcCreatorAccount.mockResolvedValue({ success: false, status: 409, message: 'This platform account is already linked to a creator.' })
    getUgcCreator.mockResolvedValue({ success: true, data: { creator: creator({ accounts: [], accountCount: 0 }) } })
    fireEvent.click(screen.getByRole('button', { name: 'Save creator' }))
    expect(await screen.findByText(/The creator was saved, but an account was not linked/)).toBeInTheDocument()
    expect(screen.getByText(/already linked to a creator/)).toBeInTheDocument()
    expect(screen.queryByText('Creator saved.')).not.toBeInTheDocument()
  })

  it('shows a directory error', async () => {
    getUgcStatus.mockResolvedValue(enabled)
    listUgcCreators.mockResolvedValue({ success: false, message: 'Creators could not be loaded.' })
    renderAt({ isSuperAdmin: false, sectionAccess: ['ugc'] })
    expect(await screen.findByText('Creators could not be loaded.')).toBeInTheDocument()
  })

  it('archives and restores a creator', async () => {
    getUgcStatus.mockResolvedValue(enabled)
    const active = creator()
    const archived = creator({ status: 'archived' })
    listUgcCreators.mockResolvedValue({ success: true, data: { creators: [active], page: 1, limit: 20, total: 1 } })
    getUgcCreator
      .mockResolvedValueOnce({ success: true, data: { creator: active } })
      .mockResolvedValueOnce({ success: true, data: { creator: archived } })
      .mockResolvedValueOnce({ success: true, data: { creator: active } })
    archiveUgcCreator.mockResolvedValue({ success: true, data: { creator: archived } })
    restoreUgcCreator.mockResolvedValue({ success: true, data: { creator: active } })
    renderAt({ isSuperAdmin: false, sectionAccess: ['ugc'] })
    fireEvent.click(await screen.findByRole('button', { name: 'Open' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Archive creator' }))
    expect(await screen.findByRole('button', { name: 'Restore creator' })).toBeInTheDocument()
    expect(archiveUgcCreator).toHaveBeenCalledWith('creator-1')
    fireEvent.click(screen.getByRole('button', { name: 'Restore creator' }))
    expect(await screen.findByRole('button', { name: 'Archive creator' })).toBeInTheDocument()
    expect(restoreUgcCreator).toHaveBeenCalledWith('creator-1')
  })
})
