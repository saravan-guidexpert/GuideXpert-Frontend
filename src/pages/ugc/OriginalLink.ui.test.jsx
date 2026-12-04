import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import OriginalLinkActions, { OriginalThumb } from './OriginalLink.jsx'

const present = (value) => ({ value, availability: 'present' })
const REEL = 'https://www.instagram.com/reel/DaxoX5GIIer/'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('OriginalLinkActions', () => {
  it('opens the stored permalink in a new tab without leaking the opener', () => {
    render(<OriginalLinkActions permalink={present(REEL)} platform="instagram" format="reel" />)
    const link = screen.getByRole('link', { name: /Watch reel/ })
    expect(link.getAttribute('href')).toBe(REEL)
    expect(link.getAttribute('target')).toBe('_blank')
    expect(link.getAttribute('rel')).toBe('noopener noreferrer')
  })

  it.each([
    ['instagram', 'carousel', 'View carousel'],
    ['instagram', 'image', 'View post'],
    ['instagram', 'video', 'Watch video'],
    ['youtube', 'video', 'Watch video'],
    ['instagram', 'unknown', 'Open original content'],
  ])('labels %s %s as %s', (platform, format, label) => {
    render(<OriginalLinkActions permalink={present(REEL)} platform={platform} format={format} />)
    expect(screen.getByRole('link', { name: new RegExp(label) })).toBeTruthy()
  })

  it('copies the link and nothing else, and makes no network request', async () => {
    const writeText = vi.fn().mockResolvedValue()
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    const fetchSpy = vi.fn()
    vi.stubGlobal('fetch', fetchSpy)
    render(<OriginalLinkActions permalink={present(REEL)} platform="instagram" format="reel" />)
    fireEvent.click(screen.getByRole('button', { name: 'Copy original link' }))
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(REEL))
    expect(await screen.findByText('Link copied')).toBeTruthy()
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it('says so plainly when the copy fails', async () => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: vi.fn().mockRejectedValue(new Error('denied')) },
      configurable: true,
    })
    render(<OriginalLinkActions permalink={present(REEL)} platform="instagram" format="reel" />)
    fireEvent.click(screen.getByRole('button', { name: 'Copy original link' }))
    expect(await screen.findByText('Could not copy the link.')).toBeTruthy()
  })

  it('does not trigger the row it sits in', () => {
    const rowClick = vi.fn()
    render(
      <div onClick={rowClick}>
        <OriginalLinkActions permalink={present(REEL)} platform="instagram" format="reel" />
      </div>,
    )
    fireEvent.click(screen.getByRole('link', { name: /Watch reel/ }))
    expect(rowClick).not.toHaveBeenCalled()
  })

  it.each([
    ['missing', present(null)],
    ['unavailable', { value: null, availability: 'missing' }],
    ['an internal id', present('507f1f77bcf86cd799439011')],
    ['a script link', present('javascript:alert(1)')],
    ['another host', present('https://evil.example/reel/DaxoX5GIIer/')],
    ['plain http', present('http://www.instagram.com/reel/DaxoX5GIIer/')],
    ['nothing', undefined],
  ])('shows the unavailable state for %s', (_name, permalink) => {
    render(<OriginalLinkActions permalink={permalink} platform="instagram" format="reel" />)
    expect(screen.getByText('Original link unavailable')).toBeTruthy()
    expect(screen.queryByRole('link')).toBeNull()
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('renders the menu and text variants as links plus a copy action', () => {
    const { unmount } = render(<OriginalLinkActions variant="menu" permalink={present(REEL)} format="reel" />)
    expect(screen.getByRole('link', { name: /Watch reel/ })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Copy original link' })).toBeTruthy()
    unmount()
    render(<OriginalLinkActions variant="text" permalink={present(REEL)} format="reel" />)
    expect(screen.getByRole('link', { name: /Watch reel/ }).getAttribute('target')).toBe('_blank')
    expect(screen.getByRole('button', { name: 'Copy original link' })).toBeTruthy()
  })
})

describe('OriginalThumb', () => {
  it('shows a stored cover and falls back when it is missing, expired or broken', () => {
    const cover = 'https://scontent.cdninstagram.com/v/t51.jpg'
    const { container, rerender } = render(<OriginalThumb thumbnail={{ url: cover, availability: 'present' }} format="reel" />)
    expect(container.querySelector('img').getAttribute('src')).toBe(cover)
    fireEvent.error(container.querySelector('img'))
    expect(screen.getByText('Thumbnail unavailable')).toBeTruthy()
    rerender(<OriginalThumb thumbnail={{ url: cover, availability: 'expired' }} format="reel" />)
    expect(screen.getByText('Thumbnail expired')).toBeTruthy()
    rerender(<OriginalThumb thumbnail={null} format="reel" />)
    expect(screen.getByText('No thumbnail')).toBeTruthy()
    expect(container.querySelector('img')).toBeNull()
  })
})
