import { useEffect, useEffectEvent, useState } from 'react';
import { listUgcContentStudio, listUgcCreators } from '../../../utils/adminApi';
import { useUgcFilters } from '../analytics/filters';
import ContentLibraryStudio from './ContentLibraryStudio';
import { dayBoundary, dayKey, publicationPreset, visibleDates } from './contentStudioDates';

export default function ContentLibraryPage() {
  const { filters, update, query } = useUgcFilters();
  const [draft, setDraft] = useState(filters.q);
  const [snapshot, setSnapshot] = useState(null);
  const [creators, setCreators] = useState(null);
  const [directorySearch, setDirectorySearch] = useState('');
  const [refreshAt, setRefreshAt] = useState(() => Date.now());
  const now = new Date(refreshAt);
  let zone = filters.timezone;
  try { dayKey(now, zone); } catch { zone = 'Asia/Kolkata'; }
  const today = dayKey(now, zone);
  const anchor = /^\d{4}-\d{2}-\d{2}$/.test(filters.anchor) && Number.isFinite(Date.parse(filters.anchor)) ? filters.anchor : today;
  const scale = ['month', 'week', 'day'].includes(filters.scale) ? filters.scale : 'month';
  const dates = visibleDates(anchor, scale);
  const view = ['calendar', 'gallery', 'studio', 'table'].includes(filters.libraryView) ? filters.libraryView : 'calendar';
  const selectedDate = filters.libraryDay || (view === 'calendar' ? anchor : '');
  const mode = ['published', 'collected', 'updated', 'classified'].includes(filters.mode) ? filters.mode : 'published';
  const [activityStart, activityEnd] = filters.activityWindow === 'custom'
    ? [filters.activityStart, filters.activityEnd] : publicationPreset(filters.activityWindow || 'today', today);
  const activityFrom = filters.activityWindow === '24h' ? new Date(refreshAt - 86400000).toISOString() : dayBoundary(activityStart, zone);
  const activityTo = filters.activityWindow === '24h' ? now.toISOString() : dayBoundary(activityEnd, zone, true);
  const calendarFrom = selectedDate && selectedDate < dates[0] ? selectedDate : dates[0];
  const calendarTo = selectedDate && selectedDate > dates.at(-1) ? selectedDate : dates.at(-1);
  const visible = view === 'calendar' && (Date.parse(calendarTo) - Date.parse(calendarFrom)) <= 42 * 86400000;
  const request = JSON.stringify(query({
    timezone: zone,
    sort: filters.librarySort || (filters.sort === 'likes' ? 'publishedAt' : filters.sort),
    publishedFrom: dayBoundary(filters.publishedFrom, zone),
    publishedTo: dayBoundary(filters.publishedTo, zone, true),
    observedAt: dayBoundary(filters.observedAt, zone, true),
    q: filters.q, creatorId: filters.creator, accountId: filters.account,
    officialCategory: filters.officialCategory, primaryGenre: filters.primaryGenre, secondaryGenre: filters.secondaryGenre, detailedGenre: filters.detailedGenre,
    topic: filters.topic, language: filters.language, classificationStatus: filters.classificationStatus, reviewStatus: filters.reviewStatus,
    minLikes: filters.minLikes, maxLikes: filters.maxLikes, minViews: filters.minViews, minComments: filters.minComments,
    evidenceMode: filters.evidenceMode, contentIntent: filters.contentIntent, undated: filters.undated,
    calendarFrom: visible ? calendarFrom : undefined, calendarTo: visible ? calendarTo : undefined,
    day: selectedDate, mode, activity: filters.activity, activityFrom, activityTo,
  }, { includePage: true }));
  const key = request + ':' + refreshAt;
  const loading = snapshot?.key !== key;
  const updateSearch = useEffectEvent((value) => {
    if (value.trim() !== filters.q) update({ q: value.trim() });
  });

  useEffect(() => {
    const timer = setTimeout(() => updateSearch(draft), 300);
    return () => clearTimeout(timer);
  }, [draft]);

  useEffect(() => {
    const controller = new AbortController();
    const settle = (response) => {
      if (controller.signal.aborted || response?.aborted) return;
      setSnapshot((previous) => ({
        key, data: response?.success ? response.data : previous?.data,
        refreshed: response?.success ? Date.now() : previous?.refreshed,
        error: response?.success ? '' : response?.message || 'The content library could not be loaded.',
      }));
    };
    listUgcContentStudio(JSON.parse(request), undefined, { signal: controller.signal }).then(settle, () => settle(null));
    return () => controller.abort();
  }, [key, request]);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      listUgcCreators({ status: 'active', q: directorySearch.trim(), page: '1', limit: '100' }, undefined, { signal: controller.signal }).then((response) => {
        if (!controller.signal.aborted) setCreators(response?.success ? response.data?.creators || [] : []);
      });
    }, directorySearch ? 250 : 0);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [directorySearch]);

  function change(patch) {
    if (patch.libraryDay && view === 'calendar') patch = { ...patch, anchor: patch.libraryDay };
    if (patch.publishedFrom || patch.publishedTo) patch = { ...patch, anchor: (patch.publishedTo || patch.publishedFrom).slice(0, 10), libraryDay: '' };
    update(patch);
  }

  function reset() {
    setDraft('');
    setDirectorySearch('');
    update(Object.fromEntries(Object.keys(filters).filter((key) => !['libraryView', 'anchor', 'scale', 'mode'].includes(key)).map((key) => [key, ''])));
  }

  return (
    <ContentLibraryStudio
      loading={loading}
      error={loading ? '' : snapshot?.error || ''}
      result={snapshot?.data}
      filters={{ ...filters, timezone: zone, sort: filters.librarySort || (filters.sort === 'likes' ? 'publishedAt' : filters.sort) }}
      draft={draft}
      creators={creators}
      directorySearch={directorySearch}
      onDirectorySearch={setDirectorySearch}
      onDraft={setDraft}
      onChange={change}
      onReset={reset}
      calendar={{ today, anchor, scale, dates, selectedDate, mode, view }}
      refreshed={snapshot?.refreshed}
      onRefresh={() => setRefreshAt(Date.now())}
    />
  );
}
