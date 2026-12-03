import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getUgcAnalyticsAccount, listUgcAnalyticsCreators } from '../../../utils/adminApi';
import { formatNumber, formatPercent, metricText } from '../analytics/format';
import { useUgcFilters } from '../analytics/filters';
import { EmptyState, ErrorState, Kpi, LoadingState } from '../analytics/ui';
import AccountReport from '../analytics/AccountReport';
import YouTubePolicyNotice from '../analytics/YouTubePolicyNotice';
import { useUgcWorkspace } from './ugcWorkspaceContext';

export default function PlatformPage({ platform }) {
  const workspace = useUgcWorkspace();
  const { filters, update, query, search } = useUgcFilters();
  const [draft, setDraft] = useState(filters.q);
  const [directory, setDirectory] = useState(null);
  const [report, setReport] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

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
    setLoading(true);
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
  }, [filters.q, filters.page, platform]);

  const rows = (directory?.creators || []).flatMap((creator) => creator.accounts.map((account) => ({ creator, account })));
  const selected = rows.find((row) => row.account.accountId === filters.account) || rows[0];

  useEffect(() => {
    if (!selected) return undefined;
    const controller = new AbortController();
    getUgcAnalyticsAccount(selected.account.accountId, query({ platform }), undefined, { signal: controller.signal }).then((result) => {
      if (controller.signal.aborted) return;
      setReport(result.success ? result.data : null);
      if (result.success && workspace) workspace.setObservedAt(result.data.accountOverview?.observation?.latestObservedAt || null);
    });
    return () => controller.abort();
  }, [selected?.account?.accountId, filters.ownership, filters.format, filters.publishedFrom, filters.publishedTo, filters.observedAt, filters.sort, filters.timezone, platform]);

  if (loading) return <LoadingState label={`Loading ${platform} analytics`} />;
  if (error) return <ErrorState message={error} />;
  if (!selected) return <EmptyState message={`No ${platform} accounts match this search.`} />;

  const formats = report?.formats?.items || [];
  const reel = formats.find((item) => item.format === 'reel');
  const carousel = formats.find((item) => item.format === 'carousel');
  const duration = report?.performance?.durationSeconds;

  return (
    <div className="space-y-6">
      {platform === 'youtube' ? <YouTubePolicyNotice policy={report?.policy || report?.youtubePolicy || directory?.youtubePolicy} /> : null}
      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="min-w-[720px] w-full text-left text-sm">
          <thead className="text-xs uppercase text-slate-500">
            <tr>{['Creator', 'Username', 'Audience', 'Collected', 'Average engagement', ''].map((heading) => <th key={heading || 'action'} className="px-3 py-2">{heading}</th>)}</tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.account.accountId} className="border-t border-slate-100">
                <td className="px-3 py-3">{row.creator.displayName}</td>
                <td className="px-3 py-3">{metricText(row.account.handle)}</td>
                <td className="px-3 py-3">{platform === 'youtube' ? `${metricText(row.account.subscribers)} subscribers` : `${metricText(row.account.followers)} followers`}</td>
                <td className="px-3 py-3">{row.account.collected} collected / {metricText(row.account.providerReportedContentCount)} reported</td>
                <td className="px-3 py-3">{row.account.averageEngagement?.value == null ? 'Unavailable' : formatPercent(row.account.averageEngagement.value)}</td>
                <td className="px-3 py-3"><button type="button" className="underline" onClick={() => update({ account: row.account.accountId, platform })}>View</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {report ? (
        <>
          {platform === 'instagram' ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Kpi label="Reels in sample" value={formatNumber(reel?.count || 0)} />
              <Kpi label="Carousels in sample" value={formatNumber(carousel?.count || 0)} />
              <Kpi label="Owned" value={formatNumber(report.accountOverview.collected.owned)} />
              <Kpi label="Collaborator-associated" value={formatNumber(report.accountOverview.collected.collaboratorAssociated)} />
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              <Kpi label="Average duration" value={duration?.average == null ? 'Unavailable' : `${formatNumber(duration.average)} seconds`} detail="Collected videos with a stored duration" />
              <Kpi label="Shorts" value="Unsupported" detail="Duration is not used to classify Shorts." />
            </div>
          )}
          <AccountReport report={report} section="overview" timezone={filters.timezone} search={search} />
          <AccountReport report={report} section="posting" timezone={filters.timezone} search={search} />
          <AccountReport report={report} section="formats" timezone={filters.timezone} search={search} />
          <Link className="inline-block text-sm underline" to={`/ugc/admin/accounts/${selected.account.accountId}${search ? `?${search}` : ''}`}>Open account analytics</Link>
        </>
      ) : <LoadingState label="Loading account analytics" />}
    </div>
  );
}
