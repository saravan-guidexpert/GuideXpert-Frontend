import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { getUgcAnalyticsCreator, listUgcAnalyticsContent } from '../../../utils/adminApi';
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
  const [content, setContent] = useState(null);
  const reportRequest = useRef(0);
  const contentRequest = useRef(0);
  const key = filterKey(filters);

  useEffect(() => {
    let active = true;
    const requestId = ++reportRequest.current;
    getUgcAnalyticsCreator(creatorId, query()).then((result) => {
      if (!active || requestId !== reportRequest.current) return;
      if (!result.success) {
        setReport({ creatorId, filterKey: key, error: result.message || 'The creator analytics could not be loaded.' });
        return;
      }
      setReport({ creatorId, filterKey: key, data: result.data });
    });
    return () => {
      active = false;
    };
  }, [creatorId, filters.platform, filters.ownership, filters.format, filters.publishedFrom, filters.publishedTo, filters.observedAt, filters.sort, filters.timezone]);

  const ready = report?.creatorId === creatorId && report?.filterKey === key ? report : null;
  const accounts = ready?.data?.creatorOverview?.accounts || [];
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
        data: result.success ? result.data : null,
        error: result.success ? '' : (result.message || 'The content list could not be loaded.'),
      });
    });
    return () => {
      active = false;
    };
  }, [accountId, filters.section, filters.page, filters.sort, filters.ownership, filters.format, filters.publishedFrom, filters.publishedTo, filters.observedAt]);

  const contentReady = content?.accountId === accountId && content?.page === filters.page ? content : null;

  function resetFilters() {
    update({ ...DEFAULTS, account: '', page: '1' });
  }

  return (
    <CreatorStudio
      loading={!ready}
      error={ready?.error || ''}
      creatorName={ready?.data?.creatorOverview?.creator?.displayName || ''}
      accounts={accounts}
      selected={selected}
      filters={filters}
      search={search}
      content={contentReady?.data || null}
      contentError={contentReady?.error || ''}
      onChange={update}
      onReset={resetFilters}
    />
  );
}
