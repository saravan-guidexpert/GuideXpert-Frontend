import { useEffect, useState } from 'react';
import { getUgcAnalyticsAccount, listUgcAnalyticsCreators } from '../../../utils/adminApi';
import { useUgcFilters } from '../analytics/filters';
import InstagramDashboard from './InstagramDashboard';
import YouTubeDashboard from './YouTubeDashboard';
import YouTubePolicyNotice from '../analytics/YouTubePolicyNotice';
import { useUgcWorkspace } from './ugcWorkspaceContext';

export default function PlatformPage({ platform }) {
  const workspace = useUgcWorkspace();
  const { filters, update, query, search } = useUgcFilters();
  const [draft, setDraft] = useState(filters.q);
  const [directory, setDirectory] = useState(null);
  const [report, setReport] = useState(null);
  const [reportError, setReportError] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (draft !== filters.q) update({ q: draft, platform });
    }, 300);
    return () => clearTimeout(timer);
  }, [draft]);

  useEffect(() => {
    if (!workspace) return undefined;
    workspace.setSearch({ label: `Search ${platform} creators`, value: draft, onChange: setDraft });
    return () => workspace.setSearch(null);
  }, [workspace, draft, platform]);

  useEffect(() => {
    const controller = new AbortController();
    listUgcAnalyticsCreators({ q: filters.q || undefined, platform, page: filters.page, pageSize: '10' }, undefined, { signal: controller.signal }).then((result) => {
      if (controller.signal.aborted) return;
      if (!result.success) {
        setError(result.message || 'The directory could not be loaded.');
        setDirectory(null);
      } else {
        setError('');
        setDirectory(result.data);
      }
      setLoading(false);
    });
    return () => controller.abort();
  }, [filters.q, filters.page, platform, attempt]);

  const rows = (directory?.creators || []).flatMap((creator) => creator.accounts.map((account) => ({ creator, account })));
  const selected = rows.find((row) => row.account.accountId === filters.account) || rows[0];

  useEffect(() => {
    if (!selected) return undefined;
    const controller = new AbortController();
    const accountId = selected.account.accountId;
    getUgcAnalyticsAccount(accountId, query({ platform }), undefined, { signal: controller.signal }).then((result) => {
      if (controller.signal.aborted) return;
      if (!result.success) {
        setReport(null);
        setReportError({ accountId, message: result.message || 'The account analytics could not be retrieved.' });
        return;
      }
      setReportError(null);
      setReport(result.data);
      if (workspace) workspace.setObservedAt(result.data.accountOverview?.observation?.latestObservedAt || null);
    });
    return () => controller.abort();
  }, [selected?.account?.accountId, filters.ownership, filters.format, filters.publishedFrom, filters.publishedTo, filters.observedAt, filters.sort, filters.timezone, platform]);

  const shared = {
    loading,
    error,
    reportError: reportError && reportError.accountId === selected?.account?.accountId ? reportError.message : '',
    rows,
    directory,
    selected,
    report: selected && report?.accountOverview?.account?.id === selected.account.accountId ? report : null,
    timezone: filters.timezone,
    search,
    sort: filters.sort,
    onSelect: (accountId) => update({ account: accountId, platform }),
    onSort: (nextSort) => update({ sort: nextSort, platform }),
    onPage: (nextPage) => update({ page: String(nextPage), platform }),
    onRetry: () => setAttempt((value) => value + 1),
  };

  if (platform === 'instagram') return <InstagramDashboard {...shared} />;

  const scoped = filters.ownership !== 'associated'
    || Boolean(filters.format || filters.publishedFrom || filters.publishedTo || filters.observedAt);
  return (
    <div className="space-y-4">
      <YouTubePolicyNotice policy={report?.policy || report?.youtubePolicy || directory?.youtubePolicy} />
      <YouTubeDashboard {...shared} scoped={scoped} />
    </div>
  );
}
