import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  compactNumber,
  confidenceModel,
  detectClassificationConflict,
  engagementModel,
  evidenceLimitations,
  evidenceRows,
  heroLabels,
  historyModel,
  humanize,
  metricModel,
  momentumModel,
  ownershipEvidenceCopy,
  profileInfo,
  relatedCopy,
  signedCount,
  titleModel,
} from './contentModel.js'
import { CLASSIFICATION_BASE, buildContentDetail, buildContentPerformance } from './contentFixtures.js'

describe('presentation labels', () => {
  it('words stored enums without changing them', () => {
    assert.equal(humanize('college_campus'), 'College and Campus Life')
    assert.equal(humanize('technology_ai'), 'Technology and AI')
    assert.equal(humanize('rural_daily_life'), 'Rural daily life')
    assert.equal(humanize('review_required'), 'Review required')
    assert.equal(humanize('human_unclassified'), 'Human unclassified')
    assert.equal(humanize('metadata_only'), 'Metadata only')
    assert.equal(humanize('insufficient_data'), 'Insufficient data')
    assert.equal(humanize('Rural lifestyle depiction'), 'Rural lifestyle depiction')
    assert.equal(humanize(''), 'Not stated')
  })

  it('describes ownership evidence in words', () => {
    assert.equal(ownershipEvidenceCopy('owner_id_matches_tracked_account'), 'Owned by the tracked account.')
    assert.match(ownershipEvidenceCopy('owner_id_differs_from_tracked_account'), /not proof of an official collaboration/)
    assert.equal(ownershipEvidenceCopy(null), 'No ownership evidence is stored.')
  })
})

describe('metrics', () => {
  it('compacts large counts and keeps the exact value', () => {
    assert.equal(compactNumber(268499), '268.5K')
    assert.equal(compactNumber(7762800), '7.76M')
    assert.equal(compactNumber(2414), '2,414')
    const likes = metricModel({ value: 268499, availability: 'present' })
    assert.equal(likes.text, '268.5K')
    assert.equal(likes.exact, '268,499')
  })

  it('never turns a missing value into zero', () => {
    for (const availability of ['missing', 'unsupported', 'hidden', undefined]) {
      const model = metricModel({ value: null, availability })
      assert.notEqual(model.state, 'value')
      assert.notEqual(model.text, '0')
    }
    assert.equal(metricModel(null).text, 'Unavailable')
    assert.equal(metricModel({ value: 0, availability: 'zero' }).text, '0')
    assert.equal(metricModel({ value: 0, availability: 'present' }).text, '0')
  })

  it('reads engagement only from the server value', () => {
    const present = engagementModel({ engagement: { viewBased: { status: 'present', meanOfIndividualRates: { status: 'present', value: 3.49 } } } })
    assert.equal(present.text, '3.49%')
    assert.equal(engagementModel({ engagement: { viewBased: { status: 'withheld' } } }).state, 'withheld')
    assert.equal(engagementModel({ engagement: { viewBased: { status: 'insufficient_data', meanOfIndividualRates: null } } }).state, 'unavailable')
    assert.equal(engagementModel({}).state, 'unavailable')
  })

  it('formats signed changes', () => {
    assert.equal(signedCount(1260), '+1,260')
    assert.equal(signedCount(-5), '\u22125')
    assert.equal(signedCount(0), '0')
    assert.equal(signedCount(null), null)
  })
})

describe('title', () => {
  const content = (over) => ({ platformContentId: 'abc', title: { availability: 'unsupported', value: null }, caption: { availability: 'missing', value: null }, ...over })
  it('prefers the stored AI title and says so', () => {
    const title = titleModel(content(), { availability: 'present', contentTitle: 'People Handling Seedlings in a Rice Paddy' })
    assert.equal(title.source, 'ai')
    assert.equal(title.text, 'People Handling Seedlings in a Rice Paddy')
  })

  it('falls back to a stored title, then the caption, then the id, and invents nothing', () => {
    assert.equal(titleModel(content({ title: { availability: 'present', value: 'Stored' } }), null).source, 'provider')
    const fromCaption = titleModel(content({ caption: { availability: 'present', value: `${'word '.repeat(60)}` } }), { availability: 'unavailable' })
    assert.equal(fromCaption.source, 'caption')
    assert.ok(fromCaption.text.length <= 140)
    assert.ok(fromCaption.shortened)
    // Cut at a word boundary, never mid-word, and never ending on a dangling separator.
    assert.match(fromCaption.text, /word\u2026$/)
    assert.equal(titleModel(content(), null).text, 'abc')
  })
})

describe('classification consistency', () => {
  it('reports a secondary genre that the stored explanation denies', () => {
    const conflict = detectClassificationConflict({ ...CLASSIFICATION_BASE, secondaryGenres: ['college_campus'] })
    assert.ok(conflict)
    assert.deepEqual(conflict.genres, ['College and Campus Life'])
    assert.match(conflict.statement, /no secondary genre is warranted/)
  })

  it('stays silent when fields and explanation agree', () => {
    assert.equal(detectClassificationConflict(CLASSIFICATION_BASE), null)
    assert.equal(detectClassificationConflict({ ...CLASSIFICATION_BASE, secondaryGenres: ['travel'], explanation: 'A trip vlog with scenic travel footage.' }), null)
    assert.equal(detectClassificationConflict({ availability: 'unavailable' }), null)
  })

  it('catches a denial that names the genre itself', () => {
    const conflict = detectClassificationConflict({ ...CLASSIFICATION_BASE, secondaryGenres: ['college_campus'], explanation: 'There is no evidence of a campus setting in the frames.' })
    assert.ok(conflict)
  })

  it('does not change the stored classification', () => {
    const stored = { ...CLASSIFICATION_BASE, secondaryGenres: ['college_campus'] }
    const before = JSON.stringify(stored)
    detectClassificationConflict(stored)
    heroLabels(stored)
    assert.equal(JSON.stringify(stored), before)
  })
})

describe('confidence', () => {
  it('shows the model-reported level and no number', () => {
    const model = confidenceModel({ confidenceIndicator: 'high', confidenceMeaning: 'model_reported_uncalibrated', modelConfidence: 0.95 })
    assert.equal(model.label, 'High')
    assert.equal(model.meaning, 'Uncalibrated')
    assert.ok(!/\d/.test(`${model.label}${model.meaning}`))
    assert.match(model.help, /not measured accuracy/)
  })

  it('says so when no confidence is stored', () => {
    assert.equal(confidenceModel({}).state, 'missing')
  })
})

describe('evidence', () => {
  const base = { ...CLASSIFICATION_BASE }
  const rowsFor = (classification, format = 'reel', platform = 'instagram', hashtagCount = 4) => evidenceRows({ classification, format, platform, hashtagCount })

  it('marks supplied evidence available and does not require slides for a reel', () => {
    const byKey = Object.fromEntries(rowsFor(base).map((row) => [row.key, row]))
    assert.equal(byKey.caption.state, 'available')
    assert.equal(byKey.hashtags.state, 'available')
    assert.equal(byKey.frames.state, 'available')
    assert.equal(byKey.transcript.state, 'available')
    assert.equal(byKey.slides.state, 'not_applicable')
  })

  it('separates missing, not supplied, not applicable and unknown', () => {
    const metadata = { ...base, evidenceCoverage: { caption: true, frames: false, slides: false, transcript: false, audio: false }, missingEvidence: ['frames'] }
    const byKey = Object.fromEntries(rowsFor(metadata).map((row) => [row.key, row]))
    assert.equal(byKey.frames.state, 'missing')
    assert.equal(byKey.transcript.state, 'not_supplied')
    assert.equal(byKey.slides.state, 'not_applicable')
    const noCoverage = Object.fromEntries(rowsFor({ ...base, evidenceCoverage: null, missingEvidence: [] }).map((row) => [row.key, row]))
    assert.equal(noCoverage.caption.state, 'unknown')
    assert.equal(noCoverage.frames.state, 'unknown')
  })

  it('uses a stored frame count only when one exists', () => {
    const withCount = rowsFor({ ...base, evidenceCoverage: { ...base.evidenceCoverage, frameCount: 6 } }).find((row) => row.key === 'frames')
    assert.equal(withCount.detail, '6 sampled')
    assert.equal(rowsFor(base).find((row) => row.key === 'frames').detail, null)
  })

  it('applies slides to carousels and frames only to video', () => {
    const carousel = { ...base, evidenceCoverage: { caption: true, frames: false, slides: true, transcript: false, audio: false } }
    const byKey = Object.fromEntries(rowsFor(carousel, 'carousel').map((row) => [row.key, row]))
    assert.equal(byKey.slides.state, 'available')
    assert.equal(byKey.frames.state, 'not_applicable')
    assert.equal(byKey.transcript.state, 'not_applicable')
  })

  it('states what the evidence does not cover', () => {
    const rows = rowsFor(base)
    assert.ok(evidenceLimitations({ classification: base, rows, format: 'reel', platform: 'instagram' }).includes('Sampled video frames do not represent the entire video.'))
    const metadata = { ...base, evidenceLevel: 'metadata_only', evidenceCoverage: { caption: true, frames: false, slides: false, transcript: false, audio: false }, missingEvidence: ['transcript'] }
    const notes = evidenceLimitations({ classification: metadata, rows: rowsFor(metadata), format: 'reel', platform: 'instagram' })
    assert.ok(notes.some((note) => /Metadata-only/.test(note)))
    assert.ok(notes.some((note) => /missing: transcript/.test(note)))
    assert.ok(!notes.includes('Sampled video frames do not represent the entire video.'))
  })
})

describe('observation history', () => {
  it('chooses a state from what is stored', () => {
    assert.equal(historyModel(buildContentDetail({ observations: 0 }).history).state, 'none')
    const single = historyModel(buildContentDetail({ observations: 1 }).history)
    assert.equal(single.state, 'single')
    assert.deepEqual(single.values.map((metric) => metric.key), ['likes', 'comments', 'views'])
    assert.equal(single.values[0].model.exact, '268,499')
    const multiple = historyModel(buildContentDetail({ observations: 6 }).history)
    assert.equal(multiple.state, 'multiple')
    assert.equal(multiple.defaultKey, 'likes')
    assert.equal(multiple.series.find((entry) => entry.key === 'likes').points.length, 6)
  })

  it('treats withheld history as restricted, not as an empty series', () => {
    assert.equal(historyModel(buildContentDetail({ platform: 'youtube', format: 'video' }).history).state, 'restricted')
  })

  it('does not chart missing values or fill them with zero', () => {
    const history = {
      likes: [
        { observedAt: '2026-12-01T00:00:00.000Z', value: 10, availability: 'present' },
        { observedAt: '2026-12-02T00:00:00.000Z', value: null, availability: 'missing' },
        { observedAt: '2026-12-03T00:00:00.000Z', value: 30, availability: 'present' },
      ],
      comments: [], views: [], plays: [],
    }
    const model = historyModel(history)
    assert.equal(model.state, 'multiple')
    assert.deepEqual(model.series[0].points.map((point) => point.value), [10, 30])
    assert.equal(model.observations, 3)
  })

  it('reports an observation whose values were never recorded', () => {
    const history = { likes: [{ observedAt: '2026-12-01T00:00:00.000Z', value: null, availability: 'missing' }], comments: [], views: [], plays: [] }
    assert.equal(historyModel(history).state, 'values_missing')
  })
})

describe('momentum', () => {
  it('is unavailable without enough observations', () => {
    const model = momentumModel({ performance: buildContentPerformance({ observations: 1 }) })
    assert.equal(model.kind, 'present')
    assert.equal(model.momentum.available, false)
    assert.equal(model.momentum.title, 'Momentum unavailable')
    assert.equal(model.momentum.body, 'Additional observations are required to measure changes over time.')
    assert.equal(model.rows.find((row) => row.key === 'velocity').text, 'Unavailable')
  })

  it('shows stored change, velocity and momentum when they exist', () => {
    const model = momentumModel({ performance: buildContentPerformance({ observations: 3 }) })
    assert.equal(model.momentum.label, 'Slowing')
    assert.match(model.momentum.definition, /10% or more/)
    assert.equal(model.rows.find((row) => row.key === 'views').text, '+172,800')
    assert.equal(model.rows.find((row) => row.key === 'velocity').text, '6,992.4 per hour over 24.7 h')
  })

  it('reports withheld, loading and failed states', () => {
    assert.equal(momentumModel({ performance: { withheld: true } }).kind, 'withheld')
    assert.equal(momentumModel({ loading: true }).kind, 'loading')
    assert.equal(momentumModel({ error: 'boom' }).kind, 'error')
    assert.equal(momentumModel({ performance: null }).kind, 'unavailable')
  })
})

describe('related content and account identity', () => {
  it('explains why there is nothing to show', () => {
    assert.equal(relatedCopy({ availability: 'present', items: [{}] }), null)
    assert.match(relatedCopy({ availability: 'unavailable', reason: 'youtube_related_disabled', items: [] }), /YouTube/)
    assert.match(relatedCopy({ availability: 'empty', items: [] }), /No other Instagram content/)
  })

  it('only trusts https profile pages on known hosts', () => {
    assert.deepEqual(profileInfo({ profileUrl: 'https://www.instagram.com/farm.stories/' }), { href: 'https://www.instagram.com/farm.stories/', handle: '@farm.stories' })
    assert.equal(profileInfo({ profileUrl: 'http://www.instagram.com/x/' }), null)
    assert.equal(profileInfo({ profileUrl: 'https://evil.example.com/x/' }), null)
    assert.equal(profileInfo({ profileUrl: 'javascript:alert(1)' }), null)
    assert.equal(profileInfo({}), null)
  })
})
