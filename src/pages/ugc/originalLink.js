/**
 * Original-content links for the UGC admin screens.
 *
 * The server stores one canonical, permanent permalink per content item and
 * re-validates it before it is returned. These helpers repeat the safety
 * checks in the browser so a bad value can never become a clickable link.
 * Nothing here calls a provider, downloads media or starts any analysis.
 */

const INSTAGRAM_HOSTS = new Set(['instagram.com', 'www.instagram.com', 'm.instagram.com'])
const YOUTUBE_HOSTS = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com'])
const YOUTUBE_SHORT_HOSTS = new Set(['youtu.be', 'www.youtu.be'])

const INSTAGRAM_CODE = /^[A-Za-z0-9_-]{5,30}$/
const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/

const THUMB_HOSTS = new Set([
  'i.ytimg.com',
  'i9.ytimg.com',
  'img.youtube.com',
  'yt3.ggpht.com',
  'yt3.googleusercontent.com',
])
const THUMB_SUFFIXES = ['cdninstagram.com', 'fbcdn.net']
const VIDEO_EXTENSION = /\.(mp4|m3u8|mov|webm|m4v)(?:$|[?#])/i

function segments(pathname) {
  return pathname.split('/').filter(Boolean)
}

function instagramPathOk(pathname) {
  let parts = segments(pathname)
  if (parts.length === 3 && ['p', 'reel', 'reels', 'tv'].includes(parts[1])) parts = parts.slice(1)
  if (parts.length !== 2) return false
  return ['p', 'reel', 'reels', 'tv'].includes(parts[0]) && INSTAGRAM_CODE.test(parts[1])
}

function youtubePathOk(url, host) {
  const parts = segments(url.pathname)
  if (YOUTUBE_SHORT_HOSTS.has(host)) return parts.length === 1 && YOUTUBE_ID.test(parts[0])
  if (parts.length === 1 && parts[0] === 'watch') return YOUTUBE_ID.test(url.searchParams.get('v') || '')
  return parts.length === 2 && parts[0] === 'shorts' && YOUTUBE_ID.test(parts[1])
}

/** The link as it may be opened: an https page of one Instagram or YouTube item, or ''. */
export function permittedOriginalUrl(value) {
  if (typeof value !== 'string' || !value || value.length > 2000) return ''
  try {
    const url = new URL(value)
    if (url.protocol !== 'https:' || url.username || url.password || url.port) return ''
    const host = url.hostname.toLowerCase().replace(/\.$/, '')
    const instagram = INSTAGRAM_HOSTS.has(host)
    const youtube = YOUTUBE_HOSTS.has(host) || YOUTUBE_SHORT_HOSTS.has(host)
    if (!instagram && !youtube) return ''
    if (instagram && !instagramPathOk(url.pathname)) return ''
    if (youtube && !youtubePathOk(url, host)) return ''
    url.hash = ''
    return url.href
  } catch {
    return ''
  }
}

function thumbnailHostAllowed(hostname) {
  const host = String(hostname || '').toLowerCase().replace(/\.$/, '')
  if (THUMB_HOSTS.has(host)) return true
  return THUMB_SUFFIXES.some((suffix) => host === suffix || host.endsWith(`.${suffix}`))
}

/** A stored image host only. Video files and unknown hosts are never rendered. */
export function permittedThumbnailUrl(value) {
  if (typeof value !== 'string' || !value) return ''
  try {
    const url = new URL(value)
    if (url.protocol !== 'https:' || url.username || url.password) return ''
    if (!thumbnailHostAllowed(url.hostname)) return ''
    if (VIDEO_EXTENSION.test(url.pathname) || VIDEO_EXTENSION.test(`${url.pathname}${url.search}`)) return ''
    url.hash = ''
    return url.href
  } catch {
    return ''
  }
}

/** Accepts a plain string or a stored `{ value, availability }` metric. */
export function resolveOriginalLink(permalink) {
  if (typeof permalink === 'string') return permittedOriginalUrl(permalink)
  if (permalink && typeof permalink === 'object' && permalink.availability === 'present') {
    return permittedOriginalUrl(permalink.value)
  }
  return ''
}

/** A stored thumbnail from either `{ url }` or a `{ value }` metric. */
export function resolveThumbnail(thumbnail) {
  if (typeof thumbnail === 'string') return permittedThumbnailUrl(thumbnail)
  if (!thumbnail || typeof thumbnail !== 'object') return ''
  if (thumbnail.availability && thumbnail.availability !== 'present') return ''
  return permittedThumbnailUrl(thumbnail.url ?? thumbnail.value)
}

/** The action name, from the stored platform and content type. */
export function originalLinkLabel(platform, format) {
  if (format === 'reel') return 'Watch reel'
  if (format === 'video') return 'Watch video'
  if (format === 'carousel') return 'View carousel'
  if (format === 'image') return 'View post'
  if (platform === 'youtube') return 'Watch video'
  return 'Open original content'
}

export const ORIGINAL_LINK_UNAVAILABLE = 'Original link unavailable'
