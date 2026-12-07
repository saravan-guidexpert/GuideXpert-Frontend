import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  getUgcAnalyticsCreator,
  getUgcCreator,
  getUgcGenreQueue,
  getUgcOperationsHistory,
  getUgcOperationsOverview,
  listUgcAnalyticsContent,
  listUgcInfluencers,
} from '../../../utils/adminApi';
import { useUgcFilters } from './filters';
import CreatorStudio from './CreatorStudio';

const DEFAULTS = {
  platform: '',
  ownership: 'associated',
  format: '',
  publishedFrom: '',
  publishedTo: '',
  observedAt: '',
  sort: 'likes',
  timezone: 'Asia/Kolkata',
};

function filterKey(filters) {
  return JSON.stringify({
    platform: filters.platform,
    ownership: filters.ownership,
    format: filters.format,
    publishedFrom: filters.publishedFrom,
    publishedTo: filters.publishedTo,
    observedAt: filters.observedAt,
    sort: filters.sort,
    timezone: filters.timezone,
  });
}

export default function UgcCreatorAnalyticsPage() {
  const { creatorId } = useParams();
  const { filters, update, query, search } = useUgcFilters();
  const [report, setReport] = useState(null);
  const [creatorRecord, setCreatorRecord] = useState(null);
  const [influencerRows, setInfluencerRows] = useState([]);
  const [operationsAccounts, setOperationsAccounts] = useState([]);
  const [syncHistory, setSyncHistory] = useState([]);
  const [genreQueue, setGenreQueue] = useState([]);
  const [content, setContent] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const reportRequest = useRef(0);
  const contentRequest = useRef(0);
  const key = filterKey(filters);
  const refresh = useCallback(() => setRefreshKey((v) => v + 1), []);

  const queryParams = {
    platform: filters.platform || undefined,
    ownership: filters.ownership || undefined,
    format: filters.format || undefined,
    publishedFrom: filters.publishedFrom || undefined,
    publishedTo: filters.publishedTo || undefined,
    observedAt: filters.observedAt || undefined,
    sort: filters.sort || undefined,
    timezone: filters.timezone || undefined,
  };

  useEffect(() => {
    let active = true;
    const requestId = ++reportRequest.current;
    getUgcAnalyticsCreator(creatorId, queryParams).then((result) => {
      if (!active || requestId !== reportRequest.current) return;
      if (!result?.success) {
        setReport({ creatorId, filterKey: key, error: result?.message || 'The creator analytics could not be loaded.' });
        return;
      }
      setReport({ creatorId, filterKey: key, data: result.data });
    });
    return () => {
      active = false;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [creatorId, key, refreshKey]);

  useEffect(() => {
    let active = true;
    Promise.all([
      getUgcCreator(creatorId),
      listUgcInfluencers({ status: 'all', limit: 100 }),
      getUgcOperationsOverview({ creatorId }),
      getUgcOperationsHistory({ creatorId }),
    ]).then(([creatorRes, infRes, opsRes, histRes]) => {
      if (!active) return;
      if (creatorRes?.success) setCreatorRecord(creatorRes.data?.creator || null);
      else setCreatorRecord(null);
      if (infRes?.success) setInfluencerRows((infRes.data?.influencers || []).filter((r) => r.creatorId === creatorId));
      if (opsRes?.success) setOperationsAccounts(opsRes.data?.accounts || []);
      if (histRes?.success) setSyncHistory(histRes.data?.history || []);
    });
    return () => {
      active = false;
    };
  }, [creatorId, refreshKey]);

  const ready = report?.creatorId === creatorId && report?.filterKey === key ? report : null;
  const accounts = ready?.data?.creatorOverview?.accounts || [];
  const selected = accounts.find((account) => account.accountOverview.account.id === filters.account) || accounts[0];
  const accountId = selected?.accountOverview?.account?.id || '';

  useEffect(() => {
    if (!accountId || (filters.section !== 'content' && filters.section !== 'genres')) return undefined;
    let active = true;
    const requestId = ++contentRequest.current;
    listUgcAnalyticsContent(accountId, query({}, { includePage: true })).then((result) => {
      if (!active || requestId !== contentRequest.current) return;
      setContent({
        accountId,
        page: filters.page,
        data: result?.success ? result.data : null,
        error: result?.success ? '' : (result?.message || 'The content list could not be loaded.'),
      });
    });
    return () => {
      active = false;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accountId, filters.section, filters.page, key, refreshKey]);

  useEffect(() => {
    if (filters.section !== 'genres') return undefined;
    let active = true;
    getUgcGenreQueue().then((res) => {
      if (!active) return;
      if (res?.success) setGenreQueue(res.data?.items || []);
    });
    return () => {
      active = false;
    };
  }, [filters.section, refreshKey]);

  const contentReady = content?.accountId === accountId && content?.page === filters.page ? content : null;

  function resetFilters() {
    update({ ...DEFAULTS, account: '', page: '1' });
  }

  return (
    <CreatorStudio
      loading={!ready}
      error={ready?.error || ''}
      creatorName={ready?.data?.creatorOverview?.creator?.displayName || creatorRecord?.displayName || ''}
      creatorRecord={creatorRecord}
      accounts={accounts}
      selected={selected}
      influencerRows={influencerRows}
      operationsAccounts={operationsAccounts}
      syncHistory={syncHistory}
      genreQueue={genreQueue}
      filters={filters}
      search={search}
      content={contentReady?.data || null}
      contentError={contentReady?.error || ''}
      onChange={update}
      onReset={resetFilters}
      onRefresh={refresh}
    />
  );
}
