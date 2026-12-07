/**
 * Presentation model for the Content Intelligence page.
 *
 * Every function here is a pure read of the stored API response. Nothing
 * calls a provider, runs a model, writes data or recomputes an analytic. Raw
 * stored values are never changed: these helpers only choose how to word them.
 */
import { formatNumber, formatPercent, formatTimestamp, textValue } from '../format.js'
import { FALLBACK_GENRES } from '../genre/constants.js'

/* ------------------------------------------------------------------ labels */

// Genre ids use the product's own taxonomy names so this page matches Genre Analytics and Genre review.
const GENRE_LABELS = Object.fromEntries(FALLBACK_GENRES)

const ENUM_LABELS = {
  review_required: 'Review required',
  human_unclassified: 'Human unclassified',
  human_verified: 'Human verified',
  metadata_only: 'Metadata only',
  insufficient_data: 'Insufficient data',
  insufficient_evidence: 'Insufficient evidence',
  not_classified: 'Not classified',
  thin_metadata: 'Thin metadata',
  model_reported_uncalibrated: 'Uncalibrated',
  multimodal: 'Multimodal',
  classified: 'Classified',
  unreviewed: 'Unreviewed',
  approved: 'Approved',
  corrected: 'Corrected',
  rejected: 'Rejected',
}

/** Presentation only. "college_campus" becomes "College and Campus Life". Stored values are untouched. */
export function humanize(value, fallback = 'Not stated') {
  const raw = String(value ?? '').trim()
  if (!raw) return fallback
  if (ENUM_LABELS[raw]) return ENUM_LABELS[raw]
  if (GENRE_LABELS[raw]) return GENRE_LABELS[raw]
  if (!/[_-]/.test(raw) && raw !== raw.toLowerCase()) return raw
  const spaced = raw.replace(/[_-]+/g, ' ').toLowerCase()
  return spaced.charAt(0).toUpperCase() + spaced.slice(1)
}

export function platformLabel(platform) {
  if (platform === 'instagram') return 'Instagram'
  if (platform === 'youtube') return 'YouTube'
  return humanize(platform, 'Platform')
}

export function formatLabel(format) {
  if (format === 'reel') return 'Reel'
  if (format === 'video') return 'Video'
  if (format === 'carousel') return 'Carousel'
  if (format === 'image') return 'Image'
  if (!format || format === 'unknown') return 'Content'
  return humanize(format)
}

export function relationshipLabel(relationship) {
  if (relationship === 'owned') return 'Owned'
  if (relationship === 'collaborator') return 'Collaborator-associated'
  if (relationship === 'appeared') return 'Appeared in'
  return relationship ? humanize(relationship) : 'Association not stated'
}

/** Ownership evidence in words. The raw key stays available in Technical provenance. */
export function ownershipEvidenceCopy(evidence) {
  if (evidence === 'owner_id_matches_tracked_account') return 'Owned by the tracked account.'
  if (evidence === 'owner_id_differs_from_tracked_account') {
    return 'Published under a different owner ID than the tracked account. This is evidence of an ownership difference, not proof of an official collaboration.'
  }
  if (!evidence) return 'No ownership evidence is stored.'
  return `${humanize(evidence)}.`
}

export function reviewStatusLabel(status) {
  if (status === 'unreviewed') return 'Not yet reviewed'
  if (status === 'approved') return 'Human approved'
  if (status === 'corrected') return 'Human corrected'
  if (status === 'rejected') return 'Human rejected'
  if (status === 'insufficient') return 'Human: insufficient evidence'
  return status ? humanize(status) : 'Review status not stated'
}

export function classificationStatusLabel(status) {
  return status ? humanize(status) : 'Classification status not stated'
}

export function evidenceModeLabel(mode) {
  return mode ? humanize(mode) : 'Not stated'
}

/* ----------------------------------------------------------------- numbers */

export function compactNumber(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null
  if (Math.abs(value) < 10000) return new Intl.NumberFormat('en-US').format(value)
  return new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 2 }).format(value)
}

/**
 * A stored metric as the page shows it. A missing, hidden or unsupported value
 * is never turned into zero. Only an explicitly stored zero reads as 0.
 */
export function metricModel(metric) {
  const availability = metric?.availability
  if ((availability === 'present' || availability === 'zero')
    && typeof metric.value === 'number' && Number.isFinite(metric.value)) {
    const exact = formatNumber(metric.value)
    const compact = compactNumber(metric.value)
    return { state: 'value', value: metric.value, text: compact, exact, abbreviated: compact !== exact }
  }
  if (availability === 'zero') return { state: 'value', value: 0, text: '0', exact: '0', abbreviated: false }
  if (availability === 'hidden') return { state: 'hidden', text: 'Hidden', note: 'Hidden by provider policy' }
  if (availability === 'unsupported') return { state: 'unsupported', text: 'Unsupported', note: 'Not reported for this content' }
  return { state: 'unavailable', text: 'Unavailable', note: 'Not stored' }
}

export function signedCount(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null
  const text = formatNumber(Math.abs(value))
  if (value > 0) return `+${text}`
  if (value < 0) return `\u2212${text}`
  return '0'
}

/** View-based engagement, using only the rate the server already derived. */
export function engagementModel(detail) {
  const viewBased = detail?.engagement?.viewBased
  const mean = viewBased?.meanOfIndividualRates
  const formula = detail?.engagement?.formulas?.viewBased || null
  if (mean?.status === 'present' && typeof mean.value === 'number') {
    return { state: 'value', text: formatPercent(mean.value), exact: formatPercent(mean.value), formula, note: formula || 'Share of views that also liked or commented' }
  }
  if (viewBased?.status === 'withheld') {
    return { state: 'withheld', text: 'Withheld', formula, note: 'Derived analytics are withheld for this platform' }
  }
  if (viewBased?.status === 'unsupported') {
    return { state: 'unsupported', text: 'Unsupported', formula, note: 'Not defined for this content' }
  }
  return { state: 'unavailable', text: 'Unavailable', formula, note: 'Needs a stored view count' }
}

/* ------------------------------------------------------------------- title */

function shorten(text, limit) {
  if (text.length <= limit) return text
  const cut = text.slice(0, limit - 1)
  const space = cut.lastIndexOf(' ')
  const clean = space > limit * 0.6 ? cut.slice(0, space) : cut
  return `${clean.trimEnd().replace(/[,;:\-\u2013\u2014]+$/, '')}\u2026`
}

/** The hero title and where it came from. Titles are never invented. */
export function titleModel(content, classification) {
  const aiTitle = classification?.availability === 'present' && classification.contentTitle
    ? String(classification.contentTitle).trim()
    : ''
  if (aiTitle) return { text: aiTitle, source: 'ai' }
  const provider = textValue(content?.title)
  if (provider) return { text: provider, source: 'provider' }
  const caption = textValue(content?.caption).replace(/\s+/g, ' ').trim()
  if (caption) return { text: shorten(caption, 140), source: 'caption', shortened: caption.length > 140 }
  return { text: content?.platformContentId || 'Untitled content', source: 'id' }
}

export function titleSourceCopy(title) {
  if (title.source === 'ai') return 'AI-generated title \u00b7 from the stored classification'
  if (title.source === 'provider') return 'Title stored with the post'
  if (title.source === 'caption') return title.shortened ? 'No title stored \u00b7 shortened from the original caption' : 'No title stored \u00b7 taken from the original caption'
  return 'No title or caption is stored'
}

export function originalCaptionText(detail) {
  if (detail?.originalCaption?.availability === 'present' && typeof detail.originalCaption.value === 'string') {
    return detail.originalCaption.value
  }
  return textValue(detail?.content?.caption)
}

/* ------------------------------------------------------------ classification */

export function classificationPresent(classification) {
  return classification?.availability === 'present'
}

export function classificationLanguages(classification) {
  if (classification?.languages?.length) return classification.languages
  return classification?.language ? [classification.language] : []
}

/** The few labels worth showing in the hero. */
export function heroLabels(classification) {
  if (!classificationPresent(classification)) return []
  const labels = []
  if (classification.primaryGenre) labels.push({ key: 'primary', tone: 'intelligence', text: humanize(classification.primaryGenre), hint: 'Primary genre' })
  if (classification.detailedGenre) labels.push({ key: 'detailed', tone: 'neutral', text: humanize(classification.detailedGenre), hint: 'Detailed genre' })
  if (classification.subgenre) labels.push({ key: 'sub', tone: 'neutral', text: humanize(classification.subgenre), hint: 'Subgenre' })
  if (classification.status) {
    labels.push({
      key: 'status',
      tone: classification.status === 'classified' ? 'success' : 'warning',
      text: classificationStatusLabel(classification.status),
      hint: 'Classification status',
    })
  }
  if (classification.reviewStatus) {
    const reviewed = classification.reviewStatus !== 'unreviewed'
    labels.push({
      key: 'review',
      tone: reviewed && classification.reviewStatus !== 'rejected' && classification.reviewStatus !== 'insufficient' ? 'success' : 'neutral',
      text: reviewStatusLabel(classification.reviewStatus),
      hint: 'Human review status',
    })
  }
  return labels
}

export function unavailableClassificationCopy(classification) {
  const reason = classification?.reason || 'not_classified'
  if (reason === 'queued') return 'This post is queued for video genre classification. No genre is assigned until that classification finishes.'
  if (reason === 'classifying') return 'Video genre classification is in progress. No genre is assigned until it finishes.'
  if (reason === 'budget_blocked') return 'This post is queued for genre classification and is processed automatically.'
  if (reason === 'awaiting_historical_classification') return 'This post was collected as part of a historical import and is waiting to join the video genre queue. No genre was assigned yet.'
  if (reason === 'classification_read_failed') return 'The stored classification could not be read right now. No genre is shown.'
  return `Genre classification is not available for this content (${humanize(reason, 'not classified').toLowerCase()}). No genre was assigned.`
}

const NO_SECONDARY = /\bno\s+secondary\s+genres?\b|\bsecondary\s+genres?\s+(?:is\s+|are\s+|was\s+)?(?:not\s+warranted|unwarranted|not\s+supported|not\s+applicable)\b|\bno\s+secondary\s+(?:category|theme)\b/i

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/**
 * Compares the stored structured fields with the stored explanation. It never
 * edits either one. It only reports a disagreement it can quote.
 */
export function detectClassificationConflict(classification) {
  if (!classificationPresent(classification)) return null
  const secondary = (classification.secondaryGenres || []).filter(Boolean)
  if (!secondary.length) return null
  const text = [classification.explanation, classification.contentSummary].filter(Boolean).join(' ')
  if (!text) return null
  const sentences = text.split(/(?<=[.!?])\s+/)
  let quoted = sentences.find((sentence) => NO_SECONDARY.test(sentence))
  if (!quoted) {
    for (const genre of secondary) {
      const tokens = String(genre).split('_').filter((token) => token.length >= 4).map(escapeRegExp)
      if (!tokens.length) continue
      const denial = new RegExp(`\\b(?:no|not|without|lacks?)\\b[^.]{0,40}\\b(?:evidence|indication|sign)s?\\b[^.]{0,20}\\b(?:${tokens.join('|')})`, 'i')
      quoted = sentences.find((sentence) => denial.test(sentence))
      if (quoted) break
    }
  }
  if (!quoted) return null
  return { genres: secondary.map((genre) => humanize(genre)), statement: quoted.trim() }
}

/* ---------------------------------------------------------------- confidence */

const CONFIDENCE_LEVELS = ['insufficient', 'low', 'moderate', 'high']

export function confidenceModel(classification) {
  const indicator = classification?.confidenceIndicator
  if (!indicator) {
    return { state: 'missing', label: 'Not stated', level: 0, meaning: null, help: 'No model-reported confidence is stored for this classification.' }
  }
  const index = CONFIDENCE_LEVELS.indexOf(String(indicator).toLowerCase())
  const meaning = classification.confidenceMeaning
  const uncalibrated = !meaning || meaning === 'model_reported_uncalibrated'
  return {
    state: 'present',
    label: humanize(indicator),
    level: index + 1,
    max: CONFIDENCE_LEVELS.length,
    meaning: uncalibrated ? 'Uncalibrated' : humanize(meaning),
    help: 'Reported by the model about its own classification. It is not a probability and not measured accuracy.',
  }
}

/* -------------------------------------------------------------------- evidence */

export const EVIDENCE_STATE_LABEL = {
  available: 'Available',
  missing: 'Missing',
  not_supplied: 'Not supplied',
  not_applicable: 'Not applicable',
  unknown: 'Unknown',
}

function flagOf(value) {
  if (value === true) return true
  if (value === false) return false
  return null
}

function frameCountOf(coverage) {
  const value = coverage?.frameCount ?? coverage?.sampledFrameCount ?? coverage?.framesSupplied
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null
}

const KNOWN_EVIDENCE_KEYS = new Set([
  'caption', 'captions', 'metadata', 'hashtags', 'frames', 'frame', 'sampled_frames', 'slides', 'slide', 'image', 'images',
  'transcript', 'audio', 'spoken', 'spoken_content', 'text', 'video',
])

/**
 * One row per evidence kind, from the stored coverage object. "Missing" is used
 * only when the stored result lists the evidence as missing. A kind that simply
 * was not supplied is "Not supplied", and a kind that does not apply to the
 * format is "Not applicable". Absent evidence is never read as a failure.
 */
export function evidenceRows({ classification, format, platform, hashtagCount = 0 }) {
  if (!classificationPresent(classification)) return []
  const coverage = classification.evidenceCoverage && typeof classification.evidenceCoverage === 'object'
    ? classification.evidenceCoverage
    : null
  const missing = new Set((classification.missingEvidence || []).map((item) => String(item).toLowerCase()))
  const listedMissing = (aliases) => aliases.some((key) => missing.has(key))
  const unknownFormat = !format || format === 'unknown'
  const video = format === 'reel' || format === 'video' || platform === 'youtube'
  const carousel = format === 'carousel'

  function row(key, label, { flag, aliases = [], applicable = true, availableDetail = null, notApplicableDetail = null }) {
    let state = 'unknown'
    if (flag === true) state = 'available'
    else if (!applicable) state = 'not_applicable'
    else if (listedMissing(aliases)) state = 'missing'
    else if (flag === false) state = 'not_supplied'
    let detail = null
    if (state === 'available') detail = availableDetail
    if (state === 'not_applicable') detail = notApplicableDetail
    return { key, label, state, detail }
  }

  const caption = flagOf(coverage?.caption)
  const frames = flagOf(coverage?.frames)
  const frameCount = frameCountOf(coverage)
  const hashtagState = caption === true
    ? (hashtagCount > 0 ? 'available' : 'not_applicable')
    : (caption === false ? 'not_supplied' : 'unknown')

  return [
    row('caption', 'Original caption', { flag: caption, aliases: ['caption', 'metadata', 'text'] }),
    {
      key: 'hashtags',
      label: 'Hashtags',
      state: hashtagState,
      detail: hashtagState === 'available' ? `${formatNumber(hashtagCount)} in the caption` : (hashtagState === 'not_applicable' ? 'None in the caption' : null),
    },
    row('frames', 'Sampled video frames', {
      flag: frames,
      aliases: ['frames', 'frame', 'video', 'image', 'images'],
      applicable: video || unknownFormat,
      availableDetail: frameCount != null ? `${formatNumber(frameCount)} sampled` : null,
      notApplicableDetail: 'Frames apply to video',
    }),
    row('slides', 'Carousel slides', {
      flag: flagOf(coverage?.slides),
      aliases: ['slides', 'slide', 'carousel', 'image', 'images'],
      applicable: carousel || unknownFormat,
      notApplicableDetail: 'Slides apply to carousels',
    }),
    row('transcript', 'Transcript', {
      flag: flagOf(coverage?.transcript),
      aliases: ['transcript', 'spoken'],
      applicable: video || unknownFormat,
      notApplicableDetail: 'Speech applies to video',
    }),
    row('audio', 'Audio', {
      flag: flagOf(coverage?.audio),
      aliases: ['audio', 'spoken'],
      applicable: video || unknownFormat,
      notApplicableDetail: 'Audio applies to video',
    }),
  ]
}

export function otherEvidenceTypes(classification) {
  return (classification?.evidenceTypes || [])
    .filter((item) => item && !KNOWN_EVIDENCE_KEYS.has(String(item).toLowerCase()))
    .map((item) => humanize(item))
}

/** Plain statements of what the stored evidence does and does not cover. */
export function evidenceLimitations({ classification, rows, format, platform }) {
  if (!classificationPresent(classification)) return []
  const byKey = Object.fromEntries(rows.map((row) => [row.key, row]))
  const notes = []
  if (byKey.frames?.state === 'available') notes.push('Sampled video frames do not represent the entire video.')
  if (classification.evidenceLevel === 'metadata_only') {
    notes.push('Metadata-only classification: no image, transcript or spoken-content analysis was supplied.')
  }
  const video = format === 'reel' || format === 'video' || platform === 'youtube'
  if (video && byKey.transcript?.state === 'not_supplied' && byKey.audio?.state === 'not_supplied') {
    notes.push('No transcript or audio was supplied, so spoken content was not analyzed.')
  }
  if (classification.status === 'insufficient_evidence' || classification.confidenceIndicator === 'insufficient') {
    notes.push('The stored evidence was not enough to support a reliable genre.')
  }
  const missing = (classification.missingEvidence || []).filter(Boolean)
  if (missing.length) notes.push(`Evidence the stored result lists as missing: ${missing.map((item) => humanize(item).toLowerCase()).join(', ')}.`)
  return notes
}

/* ----------------------------------------------------------------------- history */

export const HISTORY_METRICS = [
  { key: 'likes', label: 'Likes' },
  { key: 'comments', label: 'Comments' },
  { key: 'views', label: 'Views' },
  { key: 'plays', label: 'Plays' },
]

function usablePoints(points) {
  if (!Array.isArray(points)) return []
  return points
    .filter((point) => point && point.observedAt
      && (point.availability === 'present' || point.availability === 'zero')
      && typeof point.value === 'number' && Number.isFinite(point.value)
      && !Number.isNaN(new Date(point.observedAt).getTime()))
    .map((point) => ({ observedAt: point.observedAt, time: new Date(point.observedAt).getTime(), value: point.value }))
    .sort((left, right) => left.time - right.time)
}

/**
 * Chooses the observation-history state from what is actually stored:
 * restricted, none, single or multiple. Missing values are not charted.
 */
export function historyModel(history) {
  const entries = HISTORY_METRICS.map((metric) => ({ ...metric, raw: history?.[metric.key] }))
  const restricted = entries.find((entry) => entry.raw && !Array.isArray(entry.raw) && entry.raw.status === 'withheld')
  if (restricted) return { state: 'restricted', reason: restricted.raw.reason || 'withheld' }

  const series = entries.map((entry) => ({ key: entry.key, label: entry.label, points: usablePoints(entry.raw) }))
  const observed = new Set()
  entries.forEach((entry) => {
    if (Array.isArray(entry.raw)) entry.raw.forEach((point) => point?.observedAt && observed.add(new Date(point.observedAt).getTime()))
  })
  const observations = [...observed].filter((time) => !Number.isNaN(time)).sort((left, right) => left - right)
  const longest = Math.max(0, ...series.map((entry) => entry.points.length))

  if (observations.length === 0) return { state: 'none', observations: 0, series }
  if (longest === 0) return { state: 'values_missing', observations: observations.length, series }
  if (longest < 2) {
    const latest = observations[observations.length - 1]
    const at = (key) => {
      const raw = history?.[key]
      const point = Array.isArray(raw) ? raw.find((item) => new Date(item.observedAt).getTime() === latest) : null
      return metricModel(point ? { availability: point.availability, value: point.value } : null)
    }
    return {
      state: 'single',
      observations: observations.length,
      observedAt: new Date(latest).toISOString(),
      values: HISTORY_METRICS.map((metric) => ({ ...metric, model: at(metric.key) }))
        .filter((metric) => metric.key !== 'plays' || metric.model.state === 'value'),
      series,
    }
  }
  const charted = series.filter((entry) => entry.points.length >= 1)
  const defaultKey = (series.find((entry) => entry.points.length >= 2) || charted[0]).key
  return {
    state: 'multiple',
    observations: observations.length,
    series: charted,
    defaultKey,
    latestObservedAt: new Date(observations[observations.length - 1]).toISOString(),
  }
}

const MOMENTUM_LABELS = {
  accelerating: 'Accelerating',
  slowing: 'Slowing',
  stable: 'Stable',
  declining: 'Declining',
}

export const MOMENTUM_UNAVAILABLE = {
  title: 'Momentum unavailable',
  body: 'Additional observations are required to measure changes over time.',
}

/**
 * Change, velocity and momentum exactly as the server stored them. Nothing is
 * calculated here, and one observation is never described as a trend.
 */
export function momentumModel({ performance, error, loading }) {
  if (loading) return { kind: 'loading' }
  if (error) return { kind: 'error', message: error }
  if (!performance || performance.status === 'unavailable') return { kind: 'unavailable', ...MOMENTUM_UNAVAILABLE }
  if (performance.withheld) {
    return { kind: 'withheld', title: 'Derived performance is withheld', body: 'Change, velocity and momentum stay withheld for this platform until derived analytics are approved.' }
  }
  const state = performance.momentum?.state
  const deltas = performance.deltas
  const change = (key, label) => {
    const entry = deltas?.[key]
    return { key, label, text: entry?.status === 'present' ? signedCount(entry.absolute) : 'Unavailable' }
  }
  const velocity = performance.viewVelocity
  const velocityText = velocity?.status === 'present' && Number.isFinite(velocity.perHour)
    ? `${formatNumber(Math.round(velocity.perHour * 10) / 10)} per hour over ${formatNumber(Math.round(velocity.elapsedHours * 10) / 10)} h`
    : 'Unavailable'
  const rows = deltas
    ? [change('views', 'View change'), change('likes', 'Like change'), change('comments', 'Comment change')]
    : []
  rows.push({ key: 'velocity', label: 'View velocity', text: velocityText })

  let momentum
  if (MOMENTUM_LABELS[state]) {
    const ratio = performance.momentum?.thresholds?.materialRatio
    momentum = {
      available: true,
      label: MOMENTUM_LABELS[state],
      definition: `Compares the latest view velocity with the one before it${typeof ratio === 'number' ? `. A change of ${Math.round(ratio * 100)}% or more counts as material` : ''}. Needs three stored observations.`,
    }
  } else {
    const reason = performance.momentum?.reason
    momentum = {
      available: false,
      ...MOMENTUM_UNAVAILABLE,
      detail: reason === 'fewer_than_three_observations'
        ? 'Momentum needs at least three stored observations.'
        : (reason === 'missing_interval' ? 'A stored view count is missing for part of the interval.' : null),
    }
  }
  return {
    kind: 'present',
    fixtureLabel: performance.fixture ? performance.label : null,
    rows,
    momentum,
    sampleSize: performance.sampleSize ?? null,
    hasChange: Boolean(deltas),
  }
}

/* ------------------------------------------------------------------------ related */

export function relatedCopy(related) {
  if (related?.availability === 'present' && related.items?.length) return null
  const reason = related?.reason
  if (reason === 'youtube_related_disabled') return 'Related content is not available for YouTube content.'
  if (reason === 'unsupported_platform') return 'Related content is not available for this platform.'
  if (reason === 'no_stored_classification') return 'Related content needs a stored genre classification for this item.'
  if (related?.availability === 'empty') return 'No other Instagram content shares this primary genre yet.'
  return `Related content is unavailable (${humanize(reason || related?.availability || 'empty', 'empty').toLowerCase()}).`
}

/* ---------------------------------------------------------------------- account */

const PROFILE_HOSTS = new Set(['instagram.com', 'www.instagram.com', 'm.instagram.com', 'youtube.com', 'www.youtube.com', 'm.youtube.com'])

/** A stored profile link, only if it is an https page on a known platform host. */
export function profileInfo(account) {
  const value = account?.profileUrl
  if (typeof value !== 'string' || !value || value.length > 2000) return null
  try {
    const url = new URL(value)
    if (url.protocol !== 'https:' || url.username || url.password || url.port) return null
    const host = url.hostname.toLowerCase()
    if (!PROFILE_HOSTS.has(host)) return null
    const first = url.pathname.split('/').filter(Boolean)[0] || ''
    let handle = ''
    if (host.endsWith('instagram.com') && /^[A-Za-z0-9._]{1,30}$/.test(first)) handle = `@${first}`
    if (host.endsWith('youtube.com') && /^@[\p{L}\p{N}._-]{1,60}$/u.test(first)) handle = first
    url.hash = ''
    return { href: url.href, handle }
  } catch {
    return null
  }
}

export function shortId(value) {
  const text = String(value || '')
  if (text.length <= 14) return text
  return `${text.slice(0, 6)}\u2026${text.slice(-4)}`
}

export function observationLine(value, timezone) {
  return value ? formatTimestamp(value, timezone) : 'No observation'
}
