import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { getUgcGenreDiscovery, getUgcGenreQueue, getUgcGenreWorkspace, postUgcGenreReview } from '../../../../utils/adminApi';
import { EMPTY_FILTERS, FALLBACK_GENRES, listField, readFilters } from './constants';

export function useGenreWorkspaceData({ loadDiscovery = false } = {}) {
  const [params, setParams] = useSearchParams();
  const filters = useMemo(() => readFilters(params), [params]);
  const [workspace, setWorkspace] = useState(null);
  const [queue, setQueue] = useState(null);
  const [discovery, setDiscovery] = useState(null);
  const [notice, setNotice] = useState('');
  const [selected, setSelected] = useState('');
  const [saving, setSaving] = useState(false);
  const [loadingWorkspace, setLoadingWorkspace] = useState(true);
  const [loadingQueue, setLoadingQueue] = useState(true);
  const [monitor, setMonitor] = useState({ phase: 'loading', refreshing: false, updatedAt: null, message: '' });
  const discoverySeq = useRef(0);
  const saveLock = useRef(false);
  const pollSeq = useRef(0);
  const pollBusy = useRef(false);
  const authStopped = useRef(false);

  const refreshQueue = useCallback(() => {
    setLoadingQueue(true);
    return getUgcGenreQueue().then((result) => {
      setQueue(result);
      setLoadingQueue(false);
      return result;
    });
  }, []);

  useEffect(() => {
    let active = true;
    const query = {
      platform: filters.platform || undefined,
      genre: filters.genre || undefined,
      evidenceLevel: filters.evidenceLevel || undefined,
    };
    getUgcGenreWorkspace(query).then((result) => {
      if (!active) return;
      setWorkspace(result);
      setLoadingWorkspace(false);
    });
    return () => {
      active = false;
    };
  }, [filters.platform, filters.genre, filters.evidenceLevel]);

  function applyQueueResult(result, seq) {
    if (pollSeq.current !== seq) return;
    if (result?.status === 401) {
      authStopped.current = true;
      setMonitor((current) => ({
        ...current,
        phase: 'unavailable',
        refreshing: false,
        message: 'Authentication expired. Status refresh stopped.',
      }));
      return;
    }
    if (!result || result.success === false) {
      setMonitor((current) => ({
        ...current,
        phase: current.updatedAt ? 'reconnecting' : 'unavailable',
        refreshing: false,
        message: result?.message || 'The classification status could not be read.',
      }));
      return;
    }
    const rows = result.data?.items || [];
    const processing = rows.some((item) => item.state === 'processing');
    setQueue(result);
    setMonitor({
      phase: processing ? 'live' : 'idle',
      refreshing: false,
      updatedAt: new Date().toISOString(),
      message: '',
    });
  }

  const quietRefresh = useCallback((filtersForRead) => {
    if (authStopped.current || pollBusy.current) return Promise.resolve(null);
    pollBusy.current = true;
    const seq = pollSeq.current + 1;
    pollSeq.current = seq;
    setMonitor((current) => ({ ...current, refreshing: current.phase !== 'loading' }));
    const query = {
      platform: filtersForRead.platform || undefined,
      genre: filtersForRead.genre || undefined,
      evidenceLevel: filtersForRead.evidenceLevel || undefined,
    };
    return Promise.all([
      getUgcGenreQueue(),
      getUgcGenreWorkspace(query),
    ]).then(([queueResult, workspaceResult]) => {
      if (pollSeq.current !== seq) return null;
      if (workspaceResult && workspaceResult.success !== false) setWorkspace(workspaceResult);
      applyQueueResult(queueResult, seq);
      return queueResult;
    }).catch(() => {
      applyQueueResult(null, seq);
      return null;
    }).finally(() => {
      pollBusy.current = false;
    });
  }, []);

  useEffect(() => {
    let active = true;
    const seq = pollSeq.current + 1;
    pollSeq.current = seq;
    getUgcGenreQueue().then((result) => {
      if (!active) return;
      applyQueueResult(result, seq);
      setLoadingQueue(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const queueItems = queue?.success ? (queue.data?.items || []) : [];
  const workspaceData = workspace?.success ? workspace.data : null;
  const classificationMoving = queueItems.some((item) => ['queued', 'processing', 'budget_blocked'].includes(item.state))
    || Number(workspaceData?.pending) > 0
    || Number(workspaceData?.sample?.pending) > 0;

  useEffect(() => {
    if (!classificationMoving || authStopped.current) return undefined;
    let timer;
    let stopped = false;
    const wait = monitor.phase === 'reconnecting' || monitor.phase === 'unavailable' ? 16000 : 4000;
    const tick = () => {
      if (stopped || authStopped.current) return;
      if (!document.hidden) quietRefresh(filters);
      timer = setTimeout(tick, wait);
    };
    timer = setTimeout(tick, wait);
    const onVisible = () => {
      if (document.visibilityState === 'visible' && !authStopped.current) quietRefresh(filters);
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [classificationMoving, filters, monitor.phase, quietRefresh]);

  useEffect(() => {
    if (!loadDiscovery) return undefined;
    const hasAny = Object.values(filters).some(Boolean);
    if (!hasAny) return undefined;
    const seq = discoverySeq.current + 1;
    discoverySeq.current = seq;
    let active = true;
    getUgcGenreDiscovery({
      platform: filters.platform || undefined,
      dominantGenre: filters.dominantGenre || undefined,
      secondaryGenre: filters.secondaryGenre || undefined,
      followerMin: filters.followerMin || undefined,
      followerMax: filters.followerMax || undefined,
      engagementMin: filters.engagementMin || undefined,
      coverageMin: filters.coverageMin || undefined,
      freshnessHours: filters.freshnessHours || undefined,
      topic: filters.topic || undefined,
      keyword: filters.keyword || undefined,
      contentFormat: filters.contentFormat || undefined,
      language: filters.language || undefined,
      contentIntent: filters.contentIntent || undefined,
    }).then((result) => {
      if (active && discoverySeq.current === seq) setDiscovery(result);
    });
    return () => {
      active = false;
    };
  }, [loadDiscovery, filters]);

  function applyFilters(nextFilters) {
    const next = new URLSearchParams(params);
    Object.keys(EMPTY_FILTERS).forEach((key) => {
      const value = String(nextFilters[key] || '').trim();
      if (value) next.set(key, value);
      else next.delete(key);
    });
    setParams(next);
    const seq = discoverySeq.current + 1;
    discoverySeq.current = seq;
    getUgcGenreDiscovery({
      platform: nextFilters.platform || undefined,
      dominantGenre: nextFilters.dominantGenre || undefined,
      secondaryGenre: nextFilters.secondaryGenre || undefined,
      followerMin: nextFilters.followerMin || undefined,
      followerMax: nextFilters.followerMax || undefined,
      engagementMin: nextFilters.engagementMin || undefined,
      coverageMin: nextFilters.coverageMin || undefined,
      freshnessHours: nextFilters.freshnessHours || undefined,
      topic: nextFilters.topic || undefined,
      keyword: nextFilters.keyword || undefined,
      contentFormat: nextFilters.contentFormat || undefined,
      language: nextFilters.language || undefined,
      contentIntent: nextFilters.contentIntent || undefined,
    }).then((result) => {
      if (discoverySeq.current === seq) setDiscovery(result);
    });
  }

  function resetFilters() {
    const next = new URLSearchParams(params);
    Object.keys(EMPTY_FILTERS).forEach((key) => next.delete(key));
    discoverySeq.current += 1;
    setParams(next);
    setDiscovery(null);
  }

  async function saveReview(form) {
    if (saving || saveLock.current) return null;
    saveLock.current = true;
    setSaving(true);
    setNotice('');
    try {
      const data = form instanceof FormData ? form : new FormData(form);
      const secondary = listField(data.get('secondaryGenres'));
      const topics = listField(data.get('topics'));
      const languages = listField(data.get('languages'));
      const action = data.get('action');
      const payload = {
        classificationId: data.get('classificationId'),
        action,
        primaryGenre: data.get('primaryGenre') || undefined,
        secondaryGenres: secondary,
        note: data.get('note') || undefined,
      };
      if (action === 'correct') {
        payload.detailedGenre = data.get('detailedGenre') || null;
        payload.contentTitle = data.get('contentTitle') || null;
        payload.contentSummary = data.get('contentSummary') || null;
        payload.topics = topics;
        payload.contentFormat = data.get('contentFormat') || null;
        payload.contentIntent = data.get('contentIntent') || null;
        payload.languages = languages;
      }
      const result = await postUgcGenreReview(payload);
      setNotice(result.success
        ? 'The human review was saved. OpenAI was not called. Gemini was not called.'
        : (result.message || 'The review was not saved.'));
      if (result.success) await refreshQueue();
      return result;
    } finally {
      saveLock.current = false;
      setSaving(false);
    }
  }

  const data = workspace?.success ? workspace.data : null;
  const unavailable = !workspace || workspace.success === false || data?.availability !== 'present';
  const items = queue?.success ? (queue.data.items || []) : [];
  const current = items.find((item) => item.classificationId === selected)
    || items.find((item) => item.classificationId)
    || null;
  const taxonomy = data?.taxonomy || FALLBACK_GENRES.map(([id, name]) => ({ id, name }));

  return {
    filters,
    workspace,
    queue,
    discovery,
    notice,
    selected,
    setSelected,
    saving,
    loadingWorkspace,
    loadingQueue,
    monitor,
    data,
    unavailable,
    items,
    current,
    taxonomy,
    applyFilters,
    resetFilters,
    saveReview,
    refreshQueue,
    refreshStatus: () => quietRefresh(filters),
  };
}
