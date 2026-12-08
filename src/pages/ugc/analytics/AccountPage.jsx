import { useEffect, useRef, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { getUgcAccountChanges, getUgcAnalyticsAccount, listUgcAnalyticsContent } from '../../../utils/adminApi';
import { useUgcFilters } from './filters';
import AccountStudio from './AccountStudio';
import { buildPerformanceFixture } from './performanceFixture';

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

export default function UgcAccountAnalyticsPage() {
  const { accountId } = useParams();
  const { filters, update, query, search } = useUgcFilters();
  const [params] = useSearchParams();
  const [report, setReport] = useState(null);
  const [content, setContent] = useState(null);
  const [performance, setPerformance] = useState(null);
  const reportRequest = useRef(0);
  const contentRequest = useRef(0);
  const key = filterKey(filters);

  useEffect(() => {
    const request = reportRequest.current + 1;
    reportRequest.current = request;
    getUgcAnalyticsAccount(accountId, query()).then((result) => {
      if (request !== reportRequest.current) return;
      if (!result.success) setReport({ accountId, key, error: result.message || 'The account analytics could not be loaded.' });
      else setReport({ accountId, key, data: result.data });
    });
  }, [accountId, key]);

  useEffect(() => {
    const request = contentRequest.current + 1;
    contentRequest.current = request;
    listUgcAnalyticsContent(accountId, query({}, { includePage: true })).then((result) => {
      if (request !== contentRequest.current) return;
      if (!result.success) setContent({ accountId, key, page: filters.page, error: result.message || 'Collected content could not be loaded.' });
      else setContent({ accountId, key, page: filters.page, data: result.data });
    });
  }, [accountId, filters.page, key]);

  const usePerformanceFixture = params.get('performanceFixture') === '1';
  const perfKey = `${accountId}:${filters.timezone || 'Asia/Kolkata'}`;

  useEffect(() => {
    if (usePerformanceFixture) return undefined;
    let active = true;
    getUgcAccountChanges(accountId, { comparison: 'previous_latest', timezone: filters.timezone || 'Asia/Kolkata' }).then((result) => {
      if (!active) return;
      if (!result || result.success === false) {
        const stale = result && (result.status === 404 || /not found|cannot get/i.test(result.message || ''));
        setPerformance({
          key: perfKey,
          error: stale
            ? 'This API process does not expose historical performance yet.'
            : (result && result.message) || 'Stored performance could not be loaded.',
        });
      } else setPerformance({ key: perfKey, data: result.data });
    });
    return () => {
      active = false;
    };
  }, [accountId, filters.timezone, perfKey, usePerformanceFixture]);

  const ready = report?.accountId === accountId && report?.key === key ? report : null;
  const contentReady = content?.accountId === accountId && content?.key === key && content?.page === filters.page ? content : null;
  const perfReady = usePerformanceFixture
    ? { data: buildPerformanceFixture(), error: '' }
    : (performance?.key === perfKey ? performance : null);

  return (
    <AccountStudio
      loading={!ready}
      error={ready?.error || ''}
      report={ready?.data || null}
      content={contentReady?.data || null}
      contentError={contentReady?.error || ''}
      contentLoading={!contentReady && !ready?.error}
      filters={filters}
      search={search}
      onChange={update}
      onReset={() => update({ ...DEFAULTS, page: '1' })}
      performance={perfReady?.data || null}
      performanceError={perfReady?.error || ''}
      performanceLoading={!perfReady}
    />
  );
}
