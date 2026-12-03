export const FILTER_KEYS = ['platform', 'ownership', 'format', 'from', 'to', 'cutoff', 'tz'];

export const MAX_SUBJECTS = 5;
export const MIN_COMPARE_SUBJECTS = 2;

export const WORKSPACES = [
  ['compare', 'Compare'],
  ['discovery', 'Discovery'],
  ['campaign', 'Campaign brief'],
  ['ai', 'AI analysis'],
];

export const OBJECTIVES = [
  ['overall_performance', 'Overall content performance'],
  ['content_genre_relevance', 'Content and genre relevance'],
  ['engagement_growth', 'Engagement and growth'],
  ['brand_awareness', 'Brand awareness'],
  ['product_promotion', 'Product promotion'],
  ['educational_campaigns', 'Educational campaigns'],
  ['engineering_admissions', 'Engineering admissions campaigns'],
  ['collaboration_suitability', 'Influencer collaboration suitability'],
  ['custom', 'Custom campaign requirements'],
];

export const METRIC_GROUPS = [
  {
    id: 'audience',
    label: 'Audience',
    rows: [
      ['Followers', 'followers'],
      ['Following', 'following'],
      ['Subscribers', 'subscribers'],
    ],
  },
  {
    id: 'coverage',
    label: 'Content coverage',
    rows: [
      ['Provider-reported content', 'providerContentCount'],
      ['Lifetime channel views', 'lifetimeViews'],
      ['Collected content', 'collectedCount'],
      ['Owned content', 'ownedCount'],
      ['Collaborator-associated content', 'collaboratorCount'],
    ],
  },
  {
    id: 'performance',
    label: 'Observed performance',
    rows: [
      ['Total observed likes', 'likesTotal'],
      ['Average likes', 'likesAverage'],
      ['Median likes', 'likesMedian'],
      ['Total observed comments', 'commentsTotal'],
      ['Average comments', 'commentsAverage'],
      ['Median comments', 'commentsMedian'],
      ['Observed views', 'viewsTotal'],
      ['Average views', 'viewsAverage'],
      ['Median views', 'viewsMedian'],
      ['Mean follower-based engagement', 'followerMeanEngagement', true],
      ['Cumulative follower interaction ratio', 'followerAggregateEngagement', true],
      ['Mean view-based engagement', 'viewMeanEngagement', true],
      ['Aggregate view-based engagement', 'viewAggregateEngagement', true],
      ['Mean subscriber-based interaction', 'subscriberMeanEngagement', true],
      ['Aggregate subscriber-based interaction', 'subscriberAggregateEngagement', true],
      ['Audience growth', 'followerGrowthAbsolute'],
      ['Subscriber growth', 'subscriberGrowthAbsolute'],
      ['Posts per day', 'postsPerDay'],
      ['Average interval', 'averageIntervalMs', false, 'interval'],
    ],
  },
];

export const EMPTY_REQUIREMENTS = {
  campaignDescription: '',
  desiredGenres: '',
  desiredTopics: '',
  desiredLanguage: '',
  preferredFormat: '',
  targetPerformance: '',
  constraints: '',
  budget: '',
};

export const EMPTY_DISCOVERY = {
  dominantGenre: '',
  secondaryGenre: '',
  detailedGenre: '',
  topic: '',
  keyword: '',
  language: '',
  contentIntent: '',
  contentFormat: '',
  platform: '',
  followerMin: '',
  followerMax: '',
};
