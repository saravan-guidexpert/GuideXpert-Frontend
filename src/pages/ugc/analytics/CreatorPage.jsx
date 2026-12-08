import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  getUgcAnalyticsCreator,
  getUgcCreator,
  getUgcCreatorGenrePortfolio,
  getUgcOperationsHistory,
  getUgcOperationsOverview,
  listUgcAnalyticsContent,
  listUgcInfluencers,
} from '../../../utils/adminApi';
import { dayBoundary } from '../workspace/contentStudioDates';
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
  const [portfolio, setPortfolio] = useState(null);
  const [creatorRecord, setCreatorRecord] = useState(null);
  const [influencerRows, setInfluencerRows] = useState([]);
  const [operationsAccounts, setOperationsAccounts] = useState([]);
  const [syncHistory, setSyncHistory] = useState([]);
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
    timezone: filters.timezone || undefined,
  };

  useEffect(() => {
    let active = true;
    const requestId = ++reportRequest.current;
    getUgcAnalyticsCreator(creatorId, { ...queryParams, sort: filters.sort || undefined }).then((result) => {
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

  const genreActive = filters.section === 'genres';
  const portfolioKey = JSON.stringify(queryParams);
  useEffect(() => {
    if (!genreActive) return undefined;
    const controller = new AbortController();
    const params = JSON.parse(portfolioKey);
    getUgcCreatorGenrePortfolio(creatorId, {
      ...params,
      publishedFrom: dayBoundary(params.publishedFrom, params.timezone),
      publishedTo: dayBoundary(params.publishedTo || params.publishedFrom, params.timezone, true),
    }, undefined, { signal: controller.signal })
      .then((result) => {
        if (controller.signal.aborted) return;
        const data = result?.data?.genrePortfolio;
        setPortfolio({
          creatorId,
          key: portfolioKey,
          data,
          error: result?.success && data ? '' : 'Genre intelligence could not be loaded.',
        });
      });
    return () => controller.abort();
  }, [creatorId, genreActive, portfolioKey, refreshKey]);

  const genreReady = portfolio?.creatorId === creatorId && portfolio?.key === portfolioKey ? portfolio : null;
  const ready = report?.creatorId === creatorId && report?.filterKey === key ? report : null;
  const profile = ready?.data || (genreActive && report?.creatorId === creatorId ? report.data : null);
  const accounts = profile?.creatorOverview?.accounts || [];
  const selected = accounts.find((account) => account.accountOverview.account.id === filters.account) || accounts[0];
  const accountId = selected?.accountOverview?.account?.id || '';

  useEffect(() => {
    if (!accountId || filters.section !== 'content') return undefined;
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

  const contentReady = content?.accountId === accountId && content?.page === filters.page ? content : null;

  function resetFilters() {
    update({ ...DEFAULTS, account: '', page: '1' });
  }

  return (
    <CreatorStudio
      loading={!ready}
      error={ready?.error || ''}
      genrePortfolio={genreReady}
      creatorName={profile?.creatorOverview?.creator?.displayName || creatorRecord?.displayName || ''}
      creatorRecord={creatorRecord}
      accounts={accounts}
      selected={selected}
      influencerRows={influencerRows}
      operationsAccounts={operationsAccounts}
      syncHistory={syncHistory}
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
