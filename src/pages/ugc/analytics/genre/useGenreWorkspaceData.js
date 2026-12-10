import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import * as adminApi from '../../../../utils/adminApi';
import { getUgcGenreDiscovery, getUgcGenreQueue, getUgcGenreWorkspace, postUgcGenreReview } from '../../../../utils/adminApi';
import { dayBoundary } from '../../workspace/contentStudioDates';
import { EMPTY_FILTERS, FALLBACK_GENRES, listField, normalizeFilters, readFilters } from './constants';

export function useGenreWorkspaceData({ loadDiscovery = false, pollMonitor = false } = {}) {
  const [params, setParams] = useSearchParams();
  const filters = useMemo(() => readFilters(params), [params]);
  const timezone = params.get('tz') || 'Asia/Kolkata';
  const [workspace, setWorkspace] = useState(null);
  const [queue, setQueue] = useState(null);
  const [discovery, setDiscovery] = useState(null);
  const [directoryCreators, setDirectoryCreators] = useState([]);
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
  // The discovery request last sent, so the URL change that follows applying filters does not send it again.
  const discoveryRequested = useRef('');

  const refreshQueue = useCallback(() => {
    setLoadingQueue(true);
    return getUgcGenreQueue().then((result) => {
      setQueue(result);
      setLoadingQueue(false);
      return result;
    });
  }, []);

  const workspaceQuery = useCallback((filtersForRead) => ({
    creatorId: filtersForRead.creatorId || undefined,
    platform: filtersForRead.platform || undefined,
    genre: filtersForRead.genre || undefined,
    status: filtersForRead.status || undefined,
    publishedFrom: dayBoundary(filtersForRead.publishedFrom, timezone),
    publishedTo: dayBoundary(filtersForRead.publishedTo || filtersForRead.publishedFrom, timezone, true),
    evidenceLevel: filtersForRead.evidenceLevel || undefined,
    officialCategory: filtersForRead.officialCategory || undefined,
  }), [timezone]);

  const discoveryQuery = useCallback((filtersForRead) => ({
    creatorId: filtersForRead.creatorId || undefined,
    platform: filtersForRead.platform || undefined,
    genre: filtersForRead.genre || undefined,
    status: filtersForRead.status || undefined,
    publishedFrom: dayBoundary(filtersForRead.publishedFrom, timezone),
    publishedTo: dayBoundary(filtersForRead.publishedTo || filtersForRead.publishedFrom, timezone, true),
    evidenceLevel: filtersForRead.evidenceLevel || undefined,
    dominantGenre: filtersForRead.dominantGenre || undefined,
    secondaryGenre: filtersForRead.secondaryGenre || undefined,
    followerMin: filtersForRead.followerMin || undefined,
    followerMax: filtersForRead.followerMax || undefined,
    engagementMin: filtersForRead.engagementMin || undefined,
    coverageMin: filtersForRead.coverageMin || undefined,
    freshnessHours: filtersForRead.freshnessHours || undefined,
    topic: filtersForRead.topic || undefined,
    keyword: filtersForRead.keyword || undefined,
    contentFormat: filtersForRead.contentFormat || undefined,
    language: filtersForRead.language || undefined,
    contentIntent: filtersForRead.contentIntent || undefined,
    officialCategory: filtersForRead.officialCategory || undefined,
  }), [timezone]);

  useEffect(() => {
    const fetchCreators = Object.prototype.hasOwnProperty.call(adminApi, 'listUgcCreators') ? adminApi['listUgcCreators'] : null;
    if (!loadDiscovery || typeof fetchCreators !== 'function') return undefined;
    let active = true;
    Promise.resolve(fetchCreators({ limit: 100 })).then((result) => {
      if (!active || !result?.success) return;
      const list = result.data?.creators || result.creators || [];
      if (Array.isArray(list)) setDirectoryCreators(list);
    }).catch(() => {});
    return () => {
      active = false;
    };
  }, [loadDiscovery]);

  // The workspace is read again only when a filter it uses changes, not for discovery-only filters.
  const workspaceRequest = useMemo(() => JSON.stringify(workspaceQuery(filters)), [filters, workspaceQuery]);
  const currentWorkspaceRequest = useRef(workspaceRequest);
  useEffect(() => {
    currentWorkspaceRequest.current = workspaceRequest;
  }, [workspaceRequest]);

  useEffect(() => {
    let active = true;
    setLoadingWorkspace(true);
    getUgcGenreWorkspace(JSON.parse(workspaceRequest)).then((result) => {
      if (!active) return;
      setWorkspace(result);
      setLoadingWorkspace(false);
    });
    return () => {
      active = false;
    };
  }, [workspaceRequest]);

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
    const request = JSON.stringify(workspaceQuery(filtersForRead));
    return Promise.all([
      getUgcGenreQueue(),
      getUgcGenreWorkspace(JSON.parse(request)),
    ]).then(([queueResult, workspaceResult]) => {
      if (pollSeq.current !== seq) return null;
      // Filters changed while this poll was in flight: its workspace answers the previous filters.
      if (workspaceResult && workspaceResult.success !== false && request === currentWorkspaceRequest.current) setWorkspace(workspaceResult);
      applyQueueResult(queueResult, seq);
      return queueResult;
    }).catch(() => {
      applyQueueResult(null, seq);
      return null;
    }).finally(() => {
      pollBusy.current = false;
    });
  }, [workspaceQuery]);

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
    if (!pollMonitor || !classificationMoving || authStopped.current) return undefined;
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
  }, [pollMonitor, classificationMoving, filters, monitor.phase, quietRefresh]);

  useEffect(() => {
    if (!loadDiscovery) return undefined;
    const hasAny = Object.values(filters).some(Boolean);
    if (!hasAny) {
      discoveryRequested.current = '';
      return undefined;
    }
    const request = JSON.stringify(discoveryQuery(filters));
    // Applying these filters already sent this request; the URL change that followed must not send it twice.
    if (request === discoveryRequested.current) return undefined;
    discoveryRequested.current = request;
    const seq = discoverySeq.current + 1;
    discoverySeq.current = seq;
    let active = true;
    let settled = false;
    getUgcGenreDiscovery(JSON.parse(request)).then((result) => {
      settled = true;
      if (active && discoverySeq.current === seq) setDiscovery(result);
    });
    return () => {
      active = false;
      if (!settled && discoveryRequested.current === request) discoveryRequested.current = '';
    };
  }, [loadDiscovery, filters, discoveryQuery]);

  function applyFilters(requested) {
    const nextFilters = normalizeFilters(requested);
    const next = new URLSearchParams(params);
    Object.keys(EMPTY_FILTERS).forEach((key) => {
      const value = String(nextFilters[key] || '').trim();
      if (value) next.set(key, value);
      else next.delete(key);
    });
    next.delete('page');
    setParams(next);
    const seq = discoverySeq.current + 1;
    discoverySeq.current = seq;
    const hasAny = Object.values(nextFilters).some((v) => String(v || '').trim() !== '');
    if (!hasAny) {
      discoveryRequested.current = '';
      setDiscovery(null);
      return;
    }
    const request = JSON.stringify(discoveryQuery(nextFilters));
    discoveryRequested.current = request;
    getUgcGenreDiscovery(JSON.parse(request)).then((result) => {
      if (discoverySeq.current === seq) setDiscovery(result);
    });
  }

  function resetFilters() {
    const next = new URLSearchParams(params);
    Object.keys(EMPTY_FILTERS).forEach((key) => next.delete(key));
    next.delete('page');
    discoverySeq.current += 1;
    discoveryRequested.current = '';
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

  const creators = useMemo(() => {
    const byId = new Map();
    for (const item of directoryCreators) {
      const id = String(item.id || item._id || item.creatorId || '');
      if (id) byId.set(id, item.displayName || item.name || id);
    }
    for (const item of data?.influencers || []) {
      const id = String(item.id || '');
      if (id && !byId.has(id)) byId.set(id, item.label || id);
    }
    return [...byId.entries()]
      .map(([id, label]) => ({ id, label }))
      .sort((a, b) => String(a.label).localeCompare(String(b.label)));
  }, [directoryCreators, data?.influencers]);

  return {
    filters,
    timezone,
    creators,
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
