export function perHour(gain, hours) {
  if (!Number.isFinite(gain) || !Number.isFinite(hours) || hours <= 0) return null;
  return gain / hours;
}

export function momentumLabel(previousPerHour, latestPerHour, latestGain) {
  if (previousPerHour == null || latestPerHour == null) return 'insufficient_data';
  if (latestGain < 0) return 'declining';
  if (previousPerHour > 0 && latestPerHour > 0 && (latestPerHour - previousPerHour) / previousPerHour <= -0.1) return 'slowing';
  if ((latestPerHour - previousPerHour) / Math.abs(previousPerHour) >= 0.1) return 'accelerating';
  return 'stable';
}

export function buildPerformanceFixture() {
  const firstRate = perHour(1000, 10);
  const secondRate = perHour(1260, 14);
  const state = momentumLabel(firstRate, secondRate, 1260);
  return {
    fixture: true,
    label: 'Fixture preview. These numbers are not live account data.',
    comparison: 'previous_latest',
    status: 'present',
    timezone: 'Asia/Kolkata',
    boundaries: {
      from: '2026-12-05T00:30:00.000Z',
      to: '2026-12-06T00:30:00.000Z',
      elapsedHours: 24,
    },
    account: {
      followers: { status: 'present', change: 'unchanged', absolute: 0, percentage: 0, percentageStatus: 'present', from: { value: 642 }, to: { value: 642 } },
      following: { status: 'present', change: 'unchanged', absolute: 0, percentageStatus: 'present', from: { value: 395 }, to: { value: 395 } },
      posts: { status: 'present', change: 'unchanged', absolute: 0, percentageStatus: 'unavailable', from: { value: 10 }, to: { value: 10 } },
    },
    coverage: {
      matchedCount: 1,
      newlyDiscovered: 1,
      absentFromLatestSample: 1,
      completeness: 'partial',
      warning: true,
      note: 'Items that leave the latest five-item sample are not deleted and are not still monitored.',
    },
    engagement: {
      followerBased: { latest: { status: 'present', mean: 4.2, contributingCount: 1 }, trend: { status: 'present', percentagePoints: 0.4, sampleSize: 1 } },
      viewBased: { latest: { status: 'present', mean: 2.1, contributingCount: 1 }, trend: { status: 'insufficient_comparable_data', percentagePoints: null } },
      mixedRanking: false,
    },
    latestSyncReport: {
      window: 'afternoon',
      elapsedHours: 14,
      failedAttemptKeptHistory: true,
      followerDelta: { absolute: 0, change: 'unchanged' },
      matchedSample: 1,
      newlyDiscovered: 1,
      previouslyObservedMissing: 1,
      likeDelta: 12,
      commentDelta: 1,
      viewDelta: 1260,
      latestSuccess: { status: 'completed', startedAt: '2026-12-05T10:30:00.000Z' },
      latestAttempt: { status: 'failed', startedAt: '2026-12-05T12:00:00.000Z' },
    },
    content: [
      {
        contentId: 'reel-fixture',
        platformContentId: 'reel-fixture',
        relationship: 'owned',
        owned: true,
        stale: false,
        discovery: { classification: 'matched', recentlyPublished: false },
        likes: { status: 'present', absolute: 8, change: 'increase' },
        comments: { status: 'present', absolute: 1, change: 'increase' },
        views: { status: 'present', absolute: 1260, change: 'increase' },
        viewVelocity: { status: 'present', perHour: secondRate, elapsedHours: 14, absolute: 1260 },
        momentum: { state, velocities: [{ perHour: firstRate, elapsedHours: 10, absolute: 1000 }, { perHour: secondRate, elapsedHours: 14, absolute: 1260 }] },
      },
      {
        contentId: 'older-fixture',
        platformContentId: 'older-fixture',
        relationship: 'owned',
        owned: true,
        stale: true,
        discovery: { classification: 'absent_from_latest_sample', deleted: false },
        likes: { status: 'unavailable', absolute: null },
        comments: { status: 'unavailable', absolute: null },
        views: { status: 'unavailable', absolute: null },
        viewVelocity: { status: 'unavailable', perHour: null },
        momentum: { state: 'insufficient_data' },
      },
      {
        contentId: 'new-fixture',
        platformContentId: 'new-fixture',
        relationship: 'collaborator',
        owned: false,
        collaborator: true,
        stale: false,
        publishedAt: '2026-07-14T13:46:31.000Z',
        discovery: { classification: 'previously_published_newly_sampled', recentlyPublished: false },
        likes: { status: 'present', absolute: null, change: null },
        comments: { status: 'unavailable' },
        views: { status: 'unavailable', reason: 'missing_endpoint' },
        viewVelocity: { status: 'unavailable', perHour: null },
        momentum: { state: 'insufficient_data' },
      },
    ],
    insights: [
      {
        id: 'views-reel-fixture',
        text: 'Stored views on content reel-fixture gained 1000 in 10 hours (100 per hour) and then 1260 in 14 hours (90 per hour). The later velocity is slower. The total did not fall. Sample size is 3 stored observations.',
        sampleSize: 3,
        elapsedHours: 14,
      },
    ],
  };
}

export function buildContentFixture() {
  const account = buildPerformanceFixture();
  const reel = account.content[0];
  return {
    fixture: true,
    label: account.label,
    contentId: reel.contentId,
    platformContentId: reel.platformContentId,
    relationship: 'owned',
    owned: true,
    series: [
      { observedAt: '2026-12-05T00:30:00.000Z', views: { availability: 'present', value: 0 }, likes: { availability: 'present', value: 10 }, comments: { availability: 'present', value: 1 } },
      { observedAt: '2026-12-05T10:30:00.000Z', views: { availability: 'present', value: 1000 }, likes: { availability: 'present', value: 18 }, comments: { availability: 'present', value: 2 } },
      { observedAt: '2026-12-06T00:30:00.000Z', views: { availability: 'present', value: 2260 }, likes: { availability: 'present', value: 26 }, comments: { availability: 'present', value: 3 } },
    ],
    viewVelocity: reel.viewVelocity,
    momentum: reel.momentum,
    deltas: {
      views: { status: 'present', absolute: 1260, change: 'increase', percentageStatus: 'present' },
      likes: { status: 'present', absolute: 8, change: 'increase' },
      comments: { status: 'present', absolute: 1, change: 'increase' },
    },
    sampleSize: 3,
    boundaries: { from: '2026-12-05T00:30:00.000Z', to: '2026-12-06T00:30:00.000Z', elapsedHours: 24 },
    insights: account.insights,
  };
}
