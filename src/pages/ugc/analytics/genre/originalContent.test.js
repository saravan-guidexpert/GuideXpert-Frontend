import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { describe, it } from 'node:test'
import {
  originalContentLabel,
  permittedOriginalUrl,
  permittedThumbnailUrl,
  previewFrames,
} from './originalContent.js'

describe('original content links', () => {
  it('names the action from the stored platform and type', () => {
    assert.equal(originalContentLabel('instagram', 'reel'), 'Watch original reel')
    assert.equal(originalContentLabel('instagram', 'video'), 'Watch original video')
    assert.equal(originalContentLabel('instagram', 'image'), 'View original post')
    assert.equal(originalContentLabel('instagram', 'carousel'), 'View original carousel')
    assert.equal(originalContentLabel('youtube', 'video'), 'Watch on YouTube')
  })

  it('accepts only stored platform permalinks and image hosts', () => {
    assert.equal(permittedOriginalUrl('https://www.instagram.com/reel/DaK8b0FOpqF/'), 'https://www.instagram.com/reel/DaK8b0FOpqF/')
    assert.equal(permittedOriginalUrl('https://www.youtube.com/watch?v=abcdefghijk'), 'https://www.youtube.com/watch?v=abcdefghijk')
    assert.equal(permittedOriginalUrl('6740aabbccddeeff00112233'), '')
    assert.equal(permittedOriginalUrl('https://evil.example/reel/1'), '')
    assert.equal(permittedThumbnailUrl('https://scontent.cdninstagram.com/v/t51.jpg'), 'https://scontent.cdninstagram.com/v/t51.jpg')
    assert.equal(permittedThumbnailUrl('https://i.ytimg.com/vi/abcdefghijk/hqdefault.jpg'), 'https://i.ytimg.com/vi/abcdefghijk/hqdefault.jpg')
    assert.equal(permittedThumbnailUrl('https://scontent.cdninstagram.com/v/secret-video.mp4'), '')
  })

  it('uses carousel slides when they are stored and otherwise the cover', () => {
    const slides = previewFrames({
      contentType: 'carousel',
      thumbnail: { url: 'https://scontent.cdninstagram.com/v/cover.jpg', availability: 'present' },
      carouselThumbnails: [
        'https://scontent.cdninstagram.com/v/one.jpg',
        'https://scontent.cdninstagram.com/v/clip.mp4',
      ],
    })
    assert.deepEqual(slides, ['https://scontent.cdninstagram.com/v/one.jpg'])
    assert.deepEqual(previewFrames({
      contentType: 'carousel',
      thumbnail: { url: 'https://scontent.cdninstagram.com/v/cover.jpg', availability: 'present' },
      carouselThumbnails: [],
    }), ['https://scontent.cdninstagram.com/v/cover.jpg'])
    assert.deepEqual(previewFrames({
      contentType: 'reel',
      thumbnail: { url: 'https://scontent.cdninstagram.com/v/old.jpg', availability: 'expired' },
    }), [])
  })

  it('keeps a dark, stacked review layout in the stylesheet', () => {
    const base = readFileSync(new URL('./genreStudio.css', import.meta.url), 'utf8')
    const review = readFileSync(new URL('./reviewWorkspace.css', import.meta.url), 'utf8')
    const ops = readFileSync(new URL('./operationsConsole.css', import.meta.url), 'utf8')
    assert.match(base, /\.ugc-shell\[data-theme="dark"\] \.ugc-genre-review-shell/)
    assert.match(review, /grid-template-columns: 290px minmax\(0, 1fr\)/)
    assert.match(review, /@media \(max-width: 768px\)[\s\S]*\.ugc-review-workspace\[data-view="queue"\]/)
    assert.match(ops, /@container ugc-ops-inspector \(max-width: 640px\)/)
    assert.match(ops, /grid-template-columns: clamp\(280px, 32%, 360px\) minmax\(0, 1fr\)/)
    assert.doesNotMatch(review + ops, /transform:\s*scale\(/)
  })
})