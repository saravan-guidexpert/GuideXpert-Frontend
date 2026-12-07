import test from 'node:test';
import assert from 'node:assert/strict';
import { dayBoundary, dayKey, publicationPreset, shiftDay, visibleDates } from './contentStudioDates.js';

test('uses local calendar-day boundaries in Kolkata and across DST changes', () => {
  assert.equal(dayKey(new Date('2026-12-06T18:29:59.999Z'), 'Asia/Kolkata'), '2026-12-06');
  assert.equal(dayKey(new Date('2026-12-06T18:30:00Z'), 'Asia/Kolkata'), '2026-12-07');
  assert.equal(dayBoundary('2026-12-07', 'Asia/Kolkata'), '2026-12-06T18:30:00.000Z');
  assert.equal(dayBoundary('2026-12-07', 'Asia/Kolkata', true), '2026-12-07T18:29:59.999Z');
  assert.equal(dayBoundary('2026-03-08', 'America/New_York'), '2026-03-08T05:00:00.000Z');
  assert.equal(dayBoundary('2026-03-08', 'America/New_York', true), '2026-03-09T03:59:59.999Z');
});

test('preserves leap days, ISO-week boundaries, and full month rows', () => {
  assert.equal(shiftDay('2024-02-28', 1), '2024-02-29');
  assert.deepEqual(visibleDates('2026-01-01', 'week'), [
    '2025-12-29', '2025-12-30', '2025-12-31', '2026-01-01', '2026-01-02', '2026-01-03', '2026-01-04',
  ]);
  assert.equal(visibleDates('2024-09-01', 'month').length, 42);
  assert.deepEqual(publicationPreset('lastMonth', '2026-01-04'), ['2025-12-01', '2025-12-31']);
});
