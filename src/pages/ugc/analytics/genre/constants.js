export const FALLBACK_GENRES = [
  ['education_learning', 'Education and Learning'],
  ['technology_ai', 'Technology and AI'],
  ['career_placements', 'Career and Placements'],
  ['college_campus', 'College and Campus Life'],
  ['entertainment_comedy', 'Entertainment and Comedy'],
  ['lifestyle', 'Lifestyle'],
  ['fashion_beauty', 'Fashion and Beauty'],
  ['fitness_wellness', 'Fitness and Wellness'],
  ['food_cooking', 'Food and Cooking'],
  ['travel', 'Travel'],
  ['music_dance', 'Music and Dance'],
  ['gaming', 'Gaming'],
  ['business_finance', 'Business and Finance'],
  ['motivation_self_improvement', 'Motivation and Self-Improvement'],
  ['news_informational', 'News and Informational'],
  ['sports', 'Sports'],
  ['art_creativity', 'Art and Creativity'],
  ['other', 'Other'],
  ['unclassified', 'Unclassified'],
];

export const EMPTY_FILTERS = {
  creatorId: '',
  platform: '',
  genre: '',
  status: '',
  publishedFrom: '',
  publishedTo: '',
  evidenceLevel: '',
  dominantGenre: '',
  secondaryGenre: '',
  followerMin: '',
  followerMax: '',
  engagementMin: '',
  coverageMin: '',
  freshnessHours: '',
  topic: '',
  keyword: '',
  contentFormat: '',
  language: '',
  contentIntent: '',
  officialCategory: '',
};

// Filters that read AI classifications or compare creators. Stored YouTube videos cannot answer them.
export const AI_FILTER_KEYS = [
  'genre', 'status', 'evidenceLevel', 'dominantGenre', 'secondaryGenre', 'language', 'contentIntent',
  'followerMin', 'followerMax', 'engagementMin', 'coverageMin', 'freshnessHours',
];

// A hidden filter must never keep narrowing the results.
export function normalizeFilters(filters) {
  const next = { ...filters };
  if (next.platform === 'instagram') next.officialCategory = '';
  if (next.platform === 'youtube' || next.officialCategory) AI_FILTER_KEYS.forEach((key) => { next[key] = ''; });
  return next;
}

export const PRIMARY_FILTER_KEYS = ['publishedFrom', 'publishedTo', 'creatorId', 'platform', 'genre', 'status'];

export const ADVANCED_FILTER_KEYS = [
  'keyword',
  'evidenceLevel',
  'dominantGenre',
  'secondaryGenre',
  'topic',
  'contentFormat',
  'language',
  'contentIntent',
  'followerMin',
  'followerMax',
  'engagementMin',
  'coverageMin',
  'freshnessHours',
];

export function readFilters(params) {
  return normalizeFilters(Object.fromEntries(Object.keys(EMPTY_FILTERS).map((key) => [key, params.get(key) || ''])));
}

export function listField(value) {
  return String(value || '').split(',').map((item) => item.trim()).filter(Boolean);
}

export function contentIdentity(item) {
  if (!item) return 'Untitled content';
  if (item.contentTitle) return item.contentTitle;
  if (item.caption) {
    const trimmed = String(item.caption).replace(/\s+/g, ' ').trim();
    const meaningful = trimmed.replace(/[.…·•\-_/\\|]+/g, '').trim();
    if (meaningful.length >= 2) {
      if (trimmed.length > 72) return `${trimmed.slice(0, 69)}…`;
      return trimmed;
    }
  }
  const format = item.contentType || item.contentFormat;
  if (format) return `${format.charAt(0).toUpperCase()}${format.slice(1)} content`;
  return 'Untitled content';
}

export function queueSubtitle(item) {
  const parts = [];
  if (item?.platform) parts.push(item.platform === 'youtube' ? 'YouTube' : 'Instagram');
  const format = item?.contentType || item?.contentFormat;
  if (format) parts.push(formatLabel(format));
  if (item?.publishedAt) parts.push(shortDate(item.publishedAt));
  else parts.push('Date not stored');
  return parts.join(' · ') || 'Details not stored';
}

export function formatLabel(value) {
  const raw = String(value || '').trim();
  if (!raw) return 'Content';
  if (raw === 'reel') return 'Reel';
  if (raw === 'video') return 'Video';
  if (raw === 'carousel') return 'Carousel';
  if (raw === 'image') return 'Image';
  return raw.charAt(0).toUpperCase() + raw.slice(1).replaceAll('_', ' ');
}

export function shortDate(value, timezone = 'Asia/Kolkata') {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: timezone,
  }).format(date);
}

export function stateLabel(value) {
  const raw = String(value || 'unknown');
  const map = {
    queued: 'Queued',
    processing: 'Classifying',
    budget_blocked: 'Queued',
    metadata_only: 'Metadata only',
    insufficient_evidence: 'Insufficient evidence',
    human_unclassified: 'Human unclassified',
    human_verified: 'Human verified',
    review_required: 'Review required',
    not_classified: 'Not classified',
    classified: 'Classified',
    thin_metadata: 'Thin metadata',
  };
  if (map[raw]) return map[raw];
  return raw.replaceAll('_', ' ');
}

export function genreName(taxonomy, id) {
  if (!id) return null;
  const match = (taxonomy || []).find((row) => row.id === id);
  return match?.name || id;
}

export function hasInsufficientEvidence(item) {
  if (!item) return false;
  if (item.confidenceIndicator === 'insufficient') return true;
  if (item.state === 'insufficient_evidence' || item.state === 'human_unclassified') return true;
  if (item.evidenceMode === 'metadata_only' && (item.missingEvidence || []).length) return true;
  if (/insufficient|thin_metadata|missing_evidence/i.test(item.reviewReason || '')) return true;
  return false;
}

export function formatGlyph(item) {
  const format = item?.contentType || item?.contentFormat || '';
  if (format === 'reel') return 'RL';
  if (format === 'video') return 'VD';
  if (format === 'carousel') return 'CR';
  if (format === 'image') return 'IM';
  if (item?.platform === 'youtube') return 'YT';
  if (item?.platform === 'instagram') return 'IG';
  return 'CT';
}
