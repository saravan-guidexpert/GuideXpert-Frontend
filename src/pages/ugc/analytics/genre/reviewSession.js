import { hasInsufficientEvidence } from './constants.js';

export function recordId(item) {
  return item?.classificationId || '';
}

export function isSessionReviewed(item, reviewedIds) {
  const id = recordId(item);
  return Boolean(id && reviewedIds?.has?.(id));
}

export function isStoredReviewed(item) {
  return item?.state === 'human_verified'
    || item?.reviewStatus === 'approved'
    || item?.reviewStatus === 'corrected';
}

const OPEN_REVIEW_STATES = new Set(['classified', 'review_required', 'insufficient_evidence']);

export function isHumanReviewable(item) {
  if (!item?.classificationId) return false;
  if (isStoredReviewed(item)) return false;
  if (item.state === 'human_unclassified' || item.reviewStatus === 'insufficient') return false;
  return OPEN_REVIEW_STATES.has(item.state);
}

export function needsReview(item, reviewedIds) {
  if (isSessionReviewed(item, reviewedIds)) return false;
  return isHumanReviewable(item);
}

export function orderedItems(items, sort) {
  const list = [...(items || [])];
  if (sort !== 'oldest' && sort !== 'newest') return list;
  return list
    .map((item, index) => ({
      item,
      index,
      time: Date.parse(item?.publishedAt) || 0,
    }))
    .sort((a, b) => {
      if (!a.time !== !b.time) return a.time ? -1 : 1;
      if (a.time !== b.time) return sort === 'oldest' ? a.time - b.time : b.time - a.time;
      return a.index - b.index;
    })
    .map((row) => row.item);
}

export function matchesQuery(item, query) {
  const needle = String(query || '').trim().toLowerCase();
  if (!needle) return true;
  const creators = (item?.creators || [])
    .map((creator) => `${creator?.displayName || ''} ${creator?.username || ''}`)
    .join(' ');
  const haystack = [
    item?.contentTitle,
    item?.caption,
    item?.platform,
    creators,
    ...(item?.influencers || []),
  ].join(' ').toLowerCase();
  return haystack.includes(needle);
}

export function filterQueue(items, { query = '', status = '', platform = '', tab = 'needs', reviewedIds, sort = '' } = {}) {
  return orderedItems(items, sort).filter((item) => {
    if (tab === 'reviewed' && !(isStoredReviewed(item) || isSessionReviewed(item, reviewedIds))) return false;
    if (tab === 'needs' && !needsReview(item, reviewedIds)) return false;
    if (status && item?.state !== status) return false;
    if (platform && item?.platform !== platform) return false;
    return matchesQuery(item, query);
  });
}

export function nextEligibleId(items, currentId, { reviewedIds, skippedIds, includeSkipped = false } = {}) {
  const ids = (items || []).map(recordId).filter(Boolean);
  if (!ids.length) return null;
  const reviewed = reviewedIds || new Set();
  const skipped = skippedIds || new Set();
  const index = ids.indexOf(currentId);
  const order = index === -1 ? ids : [...ids.slice(index + 1), ...ids.slice(0, index)];
  return order.find((id) => !reviewed.has(id) && (includeSkipped || !skipped.has(id))) || null;
}

export function neighborId(items, currentId, direction) {
  const ids = (items || []).map(recordId).filter(Boolean);
  const index = ids.indexOf(currentId);
  if (index === -1) return null;
  const next = index + direction;
  if (next < 0 || next >= ids.length) return null;
  return ids[next];
}

export function loadedCounts(items, reviewedIds) {
  const list = items || [];
  return {
    loaded: list.length,
    needsReview: list.filter((item) => needsReview(item, reviewedIds)).length,
    insufficient: list.filter((item) => hasInsufficientEvidence(item)).length,
    reviewed: list.filter((item) => isStoredReviewed(item) || isSessionReviewed(item, reviewedIds)).length,
    queued: list.filter((item) => item?.state === 'queued' || item?.state === 'budget_blocked').length,
    pending: list.filter((item) => item?.state === 'not_classified' || item?.state === 'pending').length,
  };
}
