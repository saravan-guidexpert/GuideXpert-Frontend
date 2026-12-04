import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { filterQueue, loadedCounts, nextEligibleId } from './reviewSession.js';

const items = [
  { classificationId: 'a', state: 'classified', platform: 'instagram', contentTitle: 'One', publishedAt: '2026-01-02T00:00:00.000Z' },
  { classificationId: 'b', state: 'insufficient_evidence', platform: 'youtube', contentTitle: 'Two', publishedAt: '2026-01-01T00:00:00.000Z' },
  { classificationId: 'c', state: 'human_verified', platform: 'instagram', contentTitle: 'Three', reviewStatus: 'approved' },
];

describe('review session navigation', () => {
  it('advances to the next unreviewed record and skips session skips', () => {
    const pool = filterQueue(items, { tab: 'needs', reviewedIds: new Set() });
    assert.deepEqual(pool.map((item) => item.classificationId), ['a', 'b']);
    assert.equal(nextEligibleId(pool, 'a', { reviewedIds: new Set(['a']), skippedIds: new Set() }), 'b');
    assert.equal(nextEligibleId(pool, 'a', { reviewedIds: new Set(), skippedIds: new Set(['b']) }), null);
    assert.equal(nextEligibleId(pool, 'b', {
      reviewedIds: new Set(),
      skippedIds: new Set(['a', 'b']),
      includeSkipped: true,
    }), 'a');
  });

  it('keeps a creator filter while counting only the loaded records', () => {
    const filtered = filterQueue(items, { query: 'two', tab: 'needs', reviewedIds: new Set() });
    assert.deepEqual(filtered.map((item) => item.classificationId), ['b']);
    const counts = loadedCounts(items, new Set(['a']));
    assert.equal(counts.loaded, 3);
    assert.equal(counts.needsReview, 1);
    assert.equal(counts.reviewed, 2);
    assert.equal(counts.insufficient, 1);
  });

  it('keeps queued attempts out of human review', () => {
    const mixed = [
      ...items,
      { attemptId: 'q1', state: 'queued', contentTitle: 'Waiting reel' },
      { attemptId: 'p1', state: 'processing', contentTitle: 'Running reel' },
    ];
    const pool = filterQueue(mixed, { tab: 'needs', reviewedIds: new Set() });
    assert.deepEqual(pool.map((item) => item.classificationId), ['a', 'b']);
    const counts = loadedCounts(mixed, new Set());
    assert.equal(counts.queued, 1);
    assert.equal(counts.needsReview, 2);
  });

  it('does not invent a next record after the last eligible id', () => {
    const pool = filterQueue(items, { tab: 'needs', reviewedIds: new Set(['a']) });
    assert.equal(nextEligibleId(pool, 'b', { reviewedIds: new Set(['a', 'b']) }), null);
  });
});
