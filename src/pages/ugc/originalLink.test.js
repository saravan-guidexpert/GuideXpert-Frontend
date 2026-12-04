import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  ORIGINAL_LINK_UNAVAILABLE,
  originalLinkLabel,
  permittedOriginalUrl,
  permittedThumbnailUrl,
  resolveOriginalLink,
  resolveThumbnail,
} from './originalLink.js'

const REEL = 'https://www.instagram.com/reel/DaxoX5GIIer/'
const POST = 'https://www.instagram.com/p/DanBHITIMbZ/'
const VIDEO = 'https://www.youtube.com/watch?v=abcdefghijk'

describe('permanent original links in the browser', () => {
  it('opens only an https item page on an Instagram or YouTube host', () => {
    assert.equal(permittedOriginalUrl(REEL), REEL)
    assert.equal(permittedOriginalUrl(POST), POST)
    assert.equal(permittedOriginalUrl(VIDEO), VIDEO)
    assert.equal(permittedOriginalUrl('https://www.youtube.com/shorts/abcdefghijk'), 'https://www.youtube.com/shorts/abcdefghijk')
    assert.equal(permittedOriginalUrl('https://youtu.be/abcdefghijk'), 'https://youtu.be/abcdefghijk')
  })

  it('rejects anything that is not a plain item page', () => {
    const rejected = [
      '',
      null,
      undefined,
      42,
      '6740aabbccddeeff00112233',
      'http://www.instagram.com/reel/DaxoX5GIIer/',
      'javascript:alert(1)',
      'data:text/html,hi',
      'https://evil.example/reel/DaxoX5GIIer/',
      'https://www.instagram.com.evil.example/reel/DaxoX5GIIer/',
      'https://user:pw@www.instagram.com/reel/DaxoX5GIIer/',
      'https://www.instagram.com:8443/reel/DaxoX5GIIer/',
      'https://www.instagram.com/',
      'https://www.instagram.com/someone/',
      'https://www.instagram.com/reel/x/',
      'https://www.youtube.com/watch?v=short',
      'https://www.youtube.com/channel/abcdefghijk',
    ]
    for (const value of rejected) assert.equal(permittedOriginalUrl(value), '', String(value))
  })

  it('drops a fragment but never invents a link', () => {
    assert.equal(permittedOriginalUrl(`${REEL}#comments`), REEL)
  })

  it('reads a stored metric only when it is present', () => {
    assert.equal(resolveOriginalLink({ value: REEL, availability: 'present' }), REEL)
    assert.equal(resolveOriginalLink({ value: REEL, availability: 'missing' }), '')
    assert.equal(resolveOriginalLink({ value: null, availability: 'unsupported' }), '')
    assert.equal(resolveOriginalLink({ value: '507f1f77bcf86cd799439011', availability: 'present' }), '')
    assert.equal(resolveOriginalLink(undefined), '')
    assert.equal(resolveOriginalLink(REEL), REEL)
  })

  it('names the action from the content type and platform', () => {
    assert.equal(originalLinkLabel('instagram', 'reel'), 'Watch reel')
    assert.equal(originalLinkLabel('instagram', 'video'), 'Watch video')
    assert.equal(originalLinkLabel('instagram', 'carousel'), 'View carousel')
    assert.equal(originalLinkLabel('instagram', 'image'), 'View post')
    assert.equal(originalLinkLabel('youtube', 'unknown'), 'Watch video')
    assert.equal(originalLinkLabel('instagram', 'unknown'), 'Open original content')
    assert.equal(originalLinkLabel(undefined, undefined), 'Open original content')
    assert.equal(ORIGINAL_LINK_UNAVAILABLE, 'Original link unavailable')
  })

  it('shows only stored image hosts as thumbnails', () => {
    const image = 'https://scontent.cdninstagram.com/v/t51.jpg'
    assert.equal(permittedThumbnailUrl(image), image)
    assert.equal(resolveThumbnail({ url: image, availability: 'present' }), image)
    assert.equal(resolveThumbnail({ url: image, availability: 'expired' }), '')
    assert.equal(resolveThumbnail({ value: image, availability: 'present' }), image)
    assert.equal(resolveThumbnail('https://scontent.cdninstagram.com/v/clip.mp4'), '')
    assert.equal(resolveThumbnail('https://evil.example/a.jpg'), '')
    assert.equal(resolveThumbnail(null), '')
  })
})
