import { useSearchParams } from 'react-router-dom';

const KEYS = {
  q: 'q',
  platform: 'platform',
  ownership: 'ownership',
  format: 'format',
  publishedFrom: 'from',
  publishedTo: 'to',
  observedAt: 'cutoff',
  sort: 'sort',
  page: 'page',
  account: 'account',
  creator: 'creator',
  timezone: 'tz',
  section: 'section',
  primaryGenre: 'primaryGenre',
  secondaryGenre: 'secondaryGenre',
  topic: 'topic',
  language: 'language',
  classificationStatus: 'classificationStatus',
  reviewStatus: 'reviewStatus',
};

export function useUgcFilters() {
  const [params, setParams] = useSearchParams();
  const filters = {
    libraryView: params.get('libraryView') || '',
    libraryDay: params.get('libraryDay') || '',
    librarySort: params.get('librarySort') || '',
    anchor: params.get('anchor') || '',
    scale: params.get('scale') || '',
    mode: params.get('mode') || '',
    activity: params.get('activity') || '',
    activityWindow: params.get('activityWindow') || '',
    activityStart: params.get('activityStart') || '',
    activityEnd: params.get('activityEnd') || '',
    minLikes: params.get('minLikes') || '',
    maxLikes: params.get('maxLikes') || '',
    minViews: params.get('minViews') || '',
    minComments: params.get('minComments') || '',
    detailedGenre: params.get('detailedGenre') || '',
    officialCategory: params.get('officialCategory') || '',
    evidenceMode: params.get('evidenceMode') || '',
    contentIntent: params.get('contentIntent') || '',
    undated: params.get('undated') || '',
    q: params.get('q') || '',
    platform: params.get('platform') || '',
    ownership: params.get('ownership') || 'associated',
    format: params.get('format') || '',
    publishedFrom: params.get('from') || '',
    publishedTo: params.get('to') || '',
    observedAt: params.get('cutoff') || '',
    sort: params.get('sort') || 'likes',
    page: params.get('page') || '1',
    account: params.get('account') || '',
    creator: params.get('creator') || '',
    timezone: params.get('tz') || 'Asia/Kolkata',
    section: params.get('section') || 'overview',
    primaryGenre: params.get('primaryGenre') || '',
    secondaryGenre: params.get('secondaryGenre') || '',
    topic: params.get('topic') || '',
    language: params.get('language') || '',
    classificationStatus: params.get('classificationStatus') || '',
    reviewStatus: params.get('reviewStatus') || '',
  };

  function update(patch) {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([key, value]) => {
      const param = KEYS[key] || key;
      if (value === undefined || value === null || value === '') next.delete(param);
      else next.set(param, String(value));
    });
    if (!Object.prototype.hasOwnProperty.call(patch, 'page')) next.delete('page');
    setParams(next);
  }

  function query(extra = {}, { includePage = false } = {}) {
    return {
      platform: filters.platform || undefined,
      ownership: filters.ownership || undefined,
      format: filters.format || undefined,
      publishedFrom: filters.publishedFrom || undefined,
      publishedTo: filters.publishedTo || undefined,
      observedAt: filters.observedAt || undefined,
      sort: filters.sort || undefined,
      timezone: filters.timezone || undefined,
      page: includePage ? filters.page : undefined,
      pageSize: includePage ? '10' : undefined,
      ...extra,
    };
  }

  return { filters, update, query, search: params.toString() };
}
