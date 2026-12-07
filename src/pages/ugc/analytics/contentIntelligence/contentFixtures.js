/**
 * Isolated fixtures for tests and browser review of the Content Intelligence
 * page. Nothing here is stored data, and nothing in the app imports this file.
 * The numbers only echo the shape of a real response.
 */

const metric = (value, availability) => ({ value, availability: availability || (value == null ? 'missing' : 'present') });

const LONG_CAPTION = [
  'Planting season in the village \ud83c\udf3e\u2728 Every seedling is tossed by hand and every field is a family effort.',
  '',
  'Respect to every farmer who feeds us. \ud83d\ude4f',
  'Supercalifragilisticexpialidocious_unbrokenwordthatshouldwrapandnotbreakthelayout_0123456789012345678901234567890123456789',
  'More at https://example.com/farmers/stories?ref=reel',
  '',
  '#villagelife #farmers #ricepaddy #telugu #agriculture #ruralindia #seedlings #respect #hardwork #india #nature #fieldwork',
  'Line seven of the caption keeps going so the collapsed state has to clamp it.',
].join('\n');

export const CLASSIFICATION_BASE = {
  availability: 'present',
  reason: null,
  liveInference: 'disabled',
  fabricated: false,
  state: 'classified',
  contentId: 'fixture-content',
  primaryGenre: 'lifestyle',
  secondaryGenres: [],
  detailedGenre: 'Rural lifestyle depiction',
  subgenre: 'Rural daily life',
  contentTitle: 'People Handling Seedlings in a Rice Paddy',
  contentSummary: 'Sampled frames show two people standing in a flooded rice paddy, handling bundles of young seedlings and tossing some into the field. The caption calls the scene beautiful and expresses respect for farmers, while the hashtag includes \u201cvillagelife\u201d. The item presents a brief rural farming scene rather than offering explicit instruction about cultivation.',
  contentIntent: 'mixed',
  topics: ['rural life', 'rice paddy', 'farmers', 'planting seedlings'],
  contentFormat: 'reel',
  language: 'Telugu',
  languages: ['Telugu', 'English'],
  keywords: ['farmers', 'village life', 'rice paddy', 'seedlings', 'rural'],
  keyTakeaways: [
    'Two people are shown in a flooded rice paddy.',
    'They handle bundles of young seedlings and toss them into the field.',
    'The caption expresses respect for farmers.',
  ],
  evidenceLevel: 'multimodal',
  evidenceTypes: ['caption', 'frames', 'transcript', 'audio'],
  evidenceCoverage: {
    caption: true,
    frames: true,
    slides: false,
    transcript: true,
    audio: true,
    note: 'Caption, hashtags, transcript, and six sampled video frames were supplied; sampled frames are not the complete video.',
  },
  confidenceIndicator: 'high',
  confidenceMeaning: 'model_reported_uncalibrated',
  explanation: 'The sampled frames show two people in a rural rice paddy handling and tossing bundles of seedlings, while the caption expresses respect for farmers. This supports a rural lifestyle depiction; there is no evidence of a campus setting, so no secondary genre is warranted.',
  reviewStatus: 'unreviewed',
  reviewRequired: false,
  status: 'classified',
  version: 1,
  modelId: 'gpt-6-luna',
  promptVersion: 'ugc-genre-prompt-4',
  taxonomyVersion: 'ugc-genres-1',
  classifiedAt: '2026-12-05T10:45:00.000Z',
  missingEvidence: [],
};

function points(key, values, times) {
  return values.map((value, index) => ({ observedAt: times[index], value, availability: value == null ? 'missing' : 'present' }));
}

const TIMES_ONE = ['2026-12-05T10:40:34.858Z'];
const TIMES_THREE = ['2026-12-03T04:40:00.000Z', '2026-12-04T10:40:00.000Z', '2026-12-05T10:40:34.858Z'];
const TIMES_SIX = ['2026-11-28T04:40:00.000Z', '2026-11-30T04:40:00.000Z', '2026-12-01T10:40:00.000Z', '2026-12-03T04:40:00.000Z', '2026-12-04T10:40:00.000Z', '2026-12-05T10:40:34.858Z'];

function historyFor(times, series) {
  const slice = (values) => values.slice(values.length - times.length);
  return {
    likes: points('likes', slice(series.likes), times),
    comments: points('comments', slice(series.comments), times),
    views: points('views', slice(series.views), times),
    plays: times.map((observedAt) => ({ observedAt, value: null, availability: 'unsupported' })),
  };
}

const SERIES = {
  likes: [201400, 233900, 247800, 258000, 263700, 268499],
  comments: [1810, 2044, 2160, 2290, 2371, 2414],
  views: [5890000, 6540000, 6910000, 7320000, 7590000, 7762800],
};

const RELATED_ITEMS = [
  { contentId: 'rel-1', platformContentId: 'DfarmerA', primaryGenre: 'lifestyle', contentTitle: 'A Random Day with Friends Beyond the Office', detailedGenre: 'Daily vlog', subgenre: null, overlappingTopics: [], permalink: 'https://www.instagram.com/reel/DfarmerA1/', permalinkAvailability: 'present', platform: 'instagram', format: 'reel', publishedAt: '2026-11-20T08:00:00.000Z' },
  { contentId: 'rel-2', platformContentId: 'DfarmerB', primaryGenre: 'lifestyle', contentTitle: 'Morning chores at the family farm before school and a very long title that should clamp onto two lines at most', detailedGenre: null, subgenre: null, overlappingTopics: ['farmers', 'rural life', 'village', 'harvest', 'monsoon'], permalink: 'https://www.instagram.com/p/DfarmerB1/', permalinkAvailability: 'present', platform: 'instagram', format: 'carousel', publishedAt: '2026-11-02T08:00:00.000Z' },
  { contentId: 'rel-3', platformContentId: 'DfarmerC', primaryGenre: 'lifestyle', contentTitle: null, detailedGenre: null, subgenre: null, overlappingTopics: ['rice paddy'], permalink: null, permalinkAvailability: 'missing', platform: 'instagram', format: 'image', publishedAt: null },
  { contentId: 'rel-4', platformContentId: 'DfarmerD', primaryGenre: 'lifestyle', contentTitle: 'Tractor day', detailedGenre: null, subgenre: null, overlappingTopics: [], permalink: 'https://www.instagram.com/reel/DfarmerD1/', permalinkAvailability: 'present', platform: 'instagram', format: 'reel', publishedAt: '2026-10-02T08:00:00.000Z' },
  { contentId: 'rel-5', platformContentId: 'DfarmerE', primaryGenre: 'lifestyle', contentTitle: 'Sunset over the paddy', detailedGenre: null, subgenre: null, overlappingTopics: ['farmers'], permalink: 'https://www.instagram.com/reel/DfarmerE1/', permalinkAvailability: 'present', platform: 'instagram', format: 'video', publishedAt: '2026-09-02T08:00:00.000Z' },
];

const THUMBS = {
  reel: 'https://scontent-fixture.cdninstagram.com/v/fixture-reel.jpg',
  image: 'https://scontent-fixture.cdninstagram.com/v/fixture-image.jpg',
  carousel: 'https://scontent-fixture.cdninstagram.com/v/fixture-carousel.jpg',
  youtube: 'https://i.ytimg.com/vi/fixture00001/hqdefault.jpg',
};

const OWNERSHIP_LIMITATION = 'A different owner id is evidence of an ownership difference. It is not proof of an official collaboration.';

/** One content detail response. Every option changes only what the matching real response would change. */
export function buildContentDetail(options = {}) {
  const {
    platform = 'instagram',
    format = 'reel',
    thumbnail = 'present',
    classification = {},
    classified = true,
    unclassifiedReason = 'not_classified',
    aiTitle = true,
    title = null,
    caption = LONG_CAPTION,
    observations = 1,
    historyWithheld = false,
    relationship = 'owned',
    relatedCount = 1,
    relatedReason = null,
    metrics = { likes: 268499, comments: 2414, views: 7762800, plays: null },
    engagement = 3.49,
    profileUrl = 'https://www.instagram.com/farm.stories/',
    ownershipRows = null,
  } = options;

  const times = observations <= 1 ? TIMES_ONE : (observations === 3 ? TIMES_THREE : TIMES_SIX);
  const thumb = THUMBS[platform === 'youtube' ? 'youtube' : format] || THUMBS.reel;
  const evidence = relationship === 'owned' ? 'owner_id_matches_tracked_account' : 'owner_id_differs_from_tracked_account';

  const classificationBody = classified
    ? { ...CLASSIFICATION_BASE, contentTitle: aiTitle ? CLASSIFICATION_BASE.contentTitle : null, contentFormat: format, ...classification }
    : { availability: 'unavailable', reason: unclassifiedReason, state: unclassifiedReason, liveInference: 'disabled', fabricated: false };

  let related;
  if (platform === 'youtube') related = { availability: 'unavailable', reason: 'youtube_related_disabled', items: [] };
  else if (relatedReason) related = { availability: 'unavailable', reason: relatedReason, items: [] };
  else if (relatedCount === 0) related = { availability: 'empty', reason: null, matchingMode: 'primary_genre_and_overlapping_topics', matchingNote: 'Deterministic Mongo match on shared primaryGenre with optional overlapping topics. Instagram only.', items: [] };
  else {
    related = {
      availability: 'present',
      reason: null,
      matchingMode: 'primary_genre_and_overlapping_topics',
      matchingNote: 'Deterministic Mongo match on shared primaryGenre with optional overlapping topics. Instagram only.',
      items: RELATED_ITEMS.slice(0, relatedCount),
    };
  }

  const accountId = '6b117a36bd5ca017566d607f';
  return {
    contractVersion: 'fixture',
    content: {
      contentId: 'fixture-content-id-0001',
      platformContentId: platform === 'youtube' ? 'fixture00001' : 'DaxoX5GIIer',
      platform,
      title: title ? metric(title) : metric(null, 'unsupported'),
      caption: caption ? metric(caption) : metric(null, 'missing'),
      description: metric(null, 'unsupported'),
      permalink: platform === 'youtube'
        ? { value: 'https://www.youtube.com/watch?v=fixture00001', availability: 'present' }
        : { value: `https://www.instagram.com/${format === 'reel' ? 'reel' : 'p'}/DaxoX5GIIer/`, availability: 'present' },
      thumbnail: thumbnail === 'present'
        ? { url: thumb, availability: 'present' }
        : { url: null, availability: thumbnail },
      format,
      formatAvailability: 'present',
      shortsClassification: metric(null, 'unsupported'),
      relationship,
      relationshipEvidence: evidence,
      publishedAt: '2026-01-28T03:40:00.000Z',
      observedAt: times[times.length - 1],
      likes: metric(metrics.likes, metrics.likes == null ? 'missing' : (metrics.likes === 0 ? 'zero' : 'present')),
      comments: metric(metrics.comments, metrics.comments == null ? 'missing' : 'present'),
      views: metric(metrics.views, metrics.views == null ? 'missing' : 'present'),
      plays: metrics.plays == null ? metric(null, 'unsupported') : metric(metrics.plays),
      durationSeconds: metric(null, 'missing'),
    },
    account: { id: accountId, platform, profileUrl: platform === 'youtube' ? null : profileUrl, identityStatus: 'verified' },
    ownership: ownershipRows || [{ accountId, relationship, relationshipEvidence: evidence }],
    history: platform === 'youtube' || historyWithheld
      ? { likes: { status: 'withheld', reason: 'derived_analytics_approval_pending', points: [] }, comments: { status: 'withheld', reason: 'derived_analytics_approval_pending', points: [] }, views: { status: 'withheld', reason: 'derived_analytics_approval_pending', points: [] }, plays: { status: 'withheld', reason: 'derived_analytics_approval_pending', points: [] } }
      : (observations === 0 ? { likes: [], comments: [], views: [], plays: [] } : historyFor(times, SERIES)),
    engagement: {
      viewBased: engagement == null
        ? (platform === 'youtube' ? { status: 'withheld', reason: 'derived_analytics_approval_pending', meanOfIndividualRates: null } : { status: 'insufficient_data', meanOfIndividualRates: null })
        : { status: 'present', meanOfIndividualRates: { status: 'present', value: engagement }, aggregateRatio: { status: 'present', value: engagement } },
      formulas: { viewBased: '(likes + comments) / views \u00d7 100', rates: 'For one content item, the mean item rate and the aggregate ratio use the same numerator and denominator.' },
    },
    dataQuality: { observations, historicalSufficiency: observations >= 2 ? 'present' : 'insufficient_data', ownershipLimitation: OWNERSHIP_LIMITATION },
    classification: classificationBody,
    originalCaption: caption ? { availability: 'present', value: caption } : { availability: 'missing', value: null },
    relatedContent: related,
  };
}

/** A performance response with three stored observations, in the real endpoint's shape. */
export function buildContentPerformance({ observations = 3 } = {}) {
  if (observations < 2) {
    return { status: 'present', deltas: null, viewVelocity: { status: 'unavailable', perHour: null }, momentum: { state: 'insufficient_data', reason: 'fewer_than_three_observations', thresholds: { minimumObservations: 3, materialRatio: 0.1 }, velocities: [] }, sampleSize: observations };
  }
  return {
    status: 'present',
    deltas: {
      likes: { status: 'present', change: 'increase', absolute: 4799 },
      comments: { status: 'present', change: 'increase', absolute: 43 },
      views: { status: 'present', change: 'increase', absolute: 172800 },
    },
    viewVelocity: { status: 'present', perHour: 6992.4, elapsedHours: 24.7 },
    momentum: observations >= 3
      ? { state: 'slowing', thresholds: { minimumObservations: 3, materialRatio: 0.1 }, velocities: [], observations }
      : { state: 'insufficient_data', reason: 'fewer_than_three_observations', thresholds: { minimumObservations: 3, materialRatio: 0.1 }, velocities: [] },
    sampleSize: observations,
  };
}

/** Named scenarios for the browser harness and the tests. */
export const SCENARIOS = {
  'reel-single': { options: {}, performance: { observations: 1 } },
  'reel-multi': { options: { observations: 6 }, performance: { observations: 6 } },
  'reel-three': { options: { observations: 3 }, performance: { observations: 3 } },
  carousel: { options: { format: 'carousel', observations: 3, classification: { evidenceCoverage: { caption: true, frames: false, slides: true, transcript: false, audio: false, note: 'Caption and four carousel slides were supplied.' }, contentFormat: 'carousel' } }, performance: { observations: 3 } },
  image: { options: { format: 'image', observations: 3, metrics: { likes: 4210, comments: 38, views: null, plays: null }, engagement: null, classification: { evidenceLevel: 'metadata_only', evidenceCoverage: { caption: true, frames: false, slides: false, transcript: false, audio: false, note: null }, confidenceIndicator: 'moderate', contentFormat: 'image' } }, performance: { observations: 3 } },
  youtube: { options: { platform: 'youtube', format: 'video', engagement: null, relationship: 'owned' }, performance: { withheld: true } },
  'no-thumbnail': { options: { thumbnail: 'missing', observations: 3 }, performance: { observations: 3 } },
  'expired-thumbnail': { options: { thumbnail: 'expired' }, performance: { observations: 1 } },
  'long-title': { options: { classification: { contentTitle: 'An exceptionally long stored title about two people handling bundles of young rice seedlings in a flooded paddy field during the planting season in a small village' } }, performance: { observations: 1 } },
  'no-ai-title': { options: { aiTitle: false, title: null, classification: { contentTitle: null } }, performance: { observations: 1 } },
  unclassified: { options: { classified: false, unclassifiedReason: 'queued' }, performance: { observations: 1 } },
  'review-required': { options: { classification: { status: 'review_required', reviewRequired: true, confidenceIndicator: 'low', secondaryGenres: [], explanation: 'The evidence is ambiguous between lifestyle and education.' } }, performance: { observations: 1 } },
  inconsistent: { options: { classification: { secondaryGenres: ['college_campus'] } }, performance: { observations: 1 } },
  'metadata-only': { options: { classification: { evidenceLevel: 'metadata_only', evidenceTypes: ['caption'], evidenceCoverage: { caption: true, frames: false, slides: false, transcript: false, audio: false, note: null }, missingEvidence: ['frames', 'transcript'], confidenceIndicator: 'low', status: 'review_required', reviewRequired: true } }, performance: { observations: 1 } },
  'no-confidence': { options: { classification: { confidenceIndicator: null } }, performance: { observations: 1 } },
  'no-coverage': { options: { classification: { evidenceCoverage: null, evidenceLevel: 'metadata_only' } }, performance: { observations: 1 } },
  'no-observations': { options: { observations: 0, metrics: { likes: null, comments: null, views: null, plays: null }, engagement: null }, performance: { observations: 0 } },
  collaborator: { options: { relationship: 'collaborator', observations: 3 }, performance: { observations: 3 } },
  'no-account-identity': { options: { profileUrl: null }, performance: { observations: 1 } },
  'related-many': { options: { relatedCount: 5, observations: 3 }, performance: { observations: 3 } },
  'related-none': { options: { relatedCount: 0 }, performance: { observations: 1 } },
  'no-caption': { options: { caption: '' }, performance: { observations: 1 } },
};

export function scenarioResponse(name) {
  const scenario = SCENARIOS[name] || SCENARIOS['reel-single'];
  const detail = buildContentDetail(scenario.options);
  let performance;
  if (scenario.performance?.withheld) performance = { withheld: true, reason: 'derived_analytics_approval_pending', platform: 'youtube', contentId: 'fixture' };
  else performance = buildContentPerformance(scenario.performance);
  return { detail, performance };
}
