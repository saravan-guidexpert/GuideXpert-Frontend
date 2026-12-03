import { useEffect, useState } from 'react';
import { listUgcContentLibrary, listUgcCreators } from '../../../utils/adminApi';
import { useUgcFilters } from '../analytics/filters';
import ContentLibraryStudio from './ContentLibraryStudio';

function libraryKey(filters) {
  return JSON.stringify({
    q: filters.q,
    platform: filters.platform,
    creator: filters.creator,
    account: filters.account,
    ownership: filters.ownership,
    format: filters.format,
    publishedFrom: filters.publishedFrom,
    publishedTo: filters.publishedTo,
    observedAt: filters.observedAt,
    sort: filters.sort,
    page: filters.page,
    timezone: filters.timezone,
    primaryGenre: filters.primaryGenre,
    secondaryGenre: filters.secondaryGenre,
    topic: filters.topic,
    language: filters.language,
    classificationStatus: filters.classificationStatus,
    reviewStatus: filters.reviewStatus,
  });
}

export default function ContentLibraryPage() {
  const { filters, update, query } = useUgcFilters();
  const [draft, setDraft] = useState(filters.q);
  const [snapshot, setSnapshot] = useState(null);
  const [creators, setCreators] = useState(null);
  const key = libraryKey(filters);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (draft !== filters.q) update({ q: draft });
    }, 300);
    return () => clearTimeout(timer);
  }, [draft, filters.q]);

  useEffect(() => {
    const controller = new AbortController();
    listUgcContentLibrary(query({
      q: filters.q || undefined,
      creatorId: filters.creator || undefined,
      accountId: filters.account || undefined,
      primaryGenre: filters.primaryGenre || undefined,
      secondaryGenre: filters.secondaryGenre || undefined,
      topic: filters.topic || undefined,
      language: filters.language || undefined,
      classificationStatus: filters.classificationStatus || undefined,
      reviewStatus: filters.reviewStatus || undefined,
    }, { includePage: true }), undefined, { signal: controller.signal }).then((response) => {
      if (controller.signal.aborted || response?.aborted) return;
      setSnapshot({ key, response });
    });
    return () => controller.abort();
  }, [key]);

  useEffect(() => {
    if (typeof listUgcCreators !== 'function') return undefined;
    let active = true;
    listUgcCreators({ status: 'active', page: '1', limit: '100' }).then((response) => {
      if (!active) return;
      setCreators(response?.success ? response.data?.creators || [] : []);
    });
    return () => {
      active = false;
    };
  }, []);

  const current = snapshot?.key === key ? snapshot.response : null;

  function reset() {
    setDraft('');
    update({
      q: '',
      platform: '',
      creator: '',
      account: '',
      ownership: '',
      format: '',
      publishedFrom: '',
      publishedTo: '',
      observedAt: '',
      sort: '',
      timezone: '',
      primaryGenre: '',
      secondaryGenre: '',
      topic: '',
      language: '',
      classificationStatus: '',
      reviewStatus: '',
    });
  }

  return (
    <ContentLibraryStudio
      loading={!current}
      error={current && !current.success ? (current.message || 'The content library could not be loaded.') : ''}
      result={current?.success ? current.data : null}
      filters={filters}
      draft={draft}
      creators={creators}
      onDraft={setDraft}
      onChange={update}
      onReset={reset}
    />
  );
}
