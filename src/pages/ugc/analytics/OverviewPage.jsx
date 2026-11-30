import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getUgcAnalyticsOverview, listUgcAnalyticsCreators, listUgcContentLibrary } from '../../../utils/adminApi';
import { formatNumber, formatPercent, formatTimestamp, metricText, textValue } from './format';
import { useUgcFilters } from './filters';
import { EmptyState, ErrorState, Kpi, LoadingState } from './ui';
import { useUgcWorkspace } from '../workspace/UgcWorkspaceLayout';

export default function UgcOverviewPage() {
  const workspace = useUgcWorkspace();
  const { filters, update, search } = useUgcFilters();
  const [draft, setDraft] = useState(filters.q);
  const [overview, setOverview] = useState(null);
  const [directory, setDirectory] = useState(null);
  const [recent, setRecent] = useState([]);
  const [top, setTop] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (draft !== filters.q) update({ q: draft });
    }, 300);
    return () => clearTimeout(timer);
  }, [draft]);

  useEffect(() => {
    if (!workspace) return undefined;
    workspace.setSearch({ label: 'Search creators', value: draft, onChange: setDraft });
    return () => workspace.setSearch(null);
  }, [workspace, draft]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    const options = { signal: controller.signal };
    Promise.all([
      getUgcAnalyticsOverview(undefined, options),
      listUgcAnalyticsCreators({ q: filters.q || undefined, platform: filters.platform || undefined, page: filters.page, pageSize: '10' }, undefined, options),
      listUgcContentLibrary({ sort: 'publishedAt', page: '1', pageSize: '5' }, undefined, options),
      listUgcContentLibrary({ sort: 'likes', page: '1', pageSize: '5' }, undefined, options),
    ]).then(([summary, creators, recentResult, topResult]) => {
      if (controller.signal.aborted || summary.aborted) return;
      if (!summary.success || !creators.success) {
        setError(summary.message || creators.message || 'The analytics could not be loaded.');
        setOverview(null);
        setDirectory(null);
      } else {
        setError('');
        setOverview(summary.data.overview);
        setDirectory(creators.data);
        setRecent(recentResult.success ? recentResult.data.content.items : []);
        setTop(topResult.success ? topResult.data.content.items : []);
        if (workspace) workspace.setObservedAt(summary.data.overview.latestObservedAt);
      }
      setLoading(false);
    });
    return () => controller.abort();
  }, [filters.q, filters.platform, filters.page]);

  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error} />;
  if (!overview) return <EmptyState message="No analytics are available." />;

  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi label="Active creators" value={formatNumber(overview.activeCreators)} />
        <Kpi label="Tracked platform accounts" value={formatNumber((overview.instagramAccounts || 0) + (overview.youtubeAccounts || 0))} detail="Instagram and YouTube stay separate" />
        <Kpi label="Instagram accounts" value={formatNumber(overview.instagramAccounts)} />
        <Kpi label="YouTube channels" value={formatNumber(overview.youtubeAccounts)} />
        <Kpi label="Verified accounts" value={formatNumber(overview.verifiedAccounts)} />
        <Kpi label="Collected content" value={formatNumber(overview.collectedContent)} detail="Distinct linked content" />
        <Kpi label="Latest observation" value={formatTimestamp(overview.latestObservedAt)} />
      </div>
      <p className="text-sm text-slate-600">{overview.audience.note} {overview.coverage.note}</p>
      {overview.coverage.complete === false ? <p className="text-sm text-slate-600">Showing collected content, not complete account history.</p> : null}
      <div className="grid min-w-0 gap-4 lg:grid-cols-2">
        <ContentList title="Recent collected content" items={recent} />
        <ContentList title="Top-performing sampled content" items={top} />
      </div>
      <form className="flex flex-col gap-3 sm:flex-row" onSubmit={(event) => event.preventDefault()}>
        {workspace ? null : (
          <label className="flex-1 text-xs font-medium text-slate-600">
            Search creators
            <input className="mt-1 w-full rounded border border-slate-300 px-3 py-2 text-sm" value={draft} onChange={(event) => setDraft(event.target.value)} />
          </label>
        )}
        <label className="text-xs font-medium text-slate-600">
          Platform
          <select className="mt-1 w-full rounded border border-slate-300 px-3 py-2 text-sm" value={filters.platform} onChange={(event) => update({ platform: event.target.value })}>
            <option value="">All platforms</option>
            <option value="instagram">Instagram</option>
            <option value="youtube">YouTube</option>
          </select>
        </label>
      </form>
      {directory?.creators?.length ? (
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="text-xs uppercase text-slate-500">
              <tr>{['Creator', 'Platform', 'Username', 'Audience', 'Collected', 'Average engagement', 'Last observed', ''].map((heading) => <th key={heading || 'action'} className="px-3 py-2">{heading}</th>)}</tr>
            </thead>
            <tbody>
              {directory.creators.flatMap((creator) => (creator.accounts.length ? creator.accounts : [{ accountId: 'none' }]).map((account) => (
                <tr key={`${creator.creatorId}-${account.accountId}`} className="border-t border-slate-100">
                  <td className="px-3 py-3 font-medium">{creator.displayName}</td>
                  <td className="px-3 py-3">{account.platform || 'Unavailable'}</td>
                  <td className="px-3 py-3">{account.handle ? metricText(account.handle) : 'Unavailable'}</td>
                  <td className="px-3 py-3">{account.platform === 'youtube' ? `${metricText(account.subscribers)} subscribers` : `${metricText(account.followers)} followers`}</td>
                  <td className="px-3 py-3">{account.collected == null ? 'Unavailable' : `${account.collected} collected / ${metricText(account.providerReportedContentCount)} reported`}</td>
                  <td className="px-3 py-3">{account.averageEngagement?.value == null ? 'Unavailable' : formatPercent(account.averageEngagement.value)}<p className="text-xs text-slate-500">{account.averageEngagement?.label}</p></td>
                  <td className="px-3 py-3">{formatTimestamp(account.lastObservedAt)}</td>
                  <td className="px-3 py-3"><Link className="font-medium underline" to={`/ugc/admin/creators/${creator.creatorId}${search ? `?${search}` : ''}`}>View analytics</Link></td>
                </tr>
              )))}
            </tbody>
          </table>
        </div>
      ) : <EmptyState message="No tracked creators match this search." />}
    </div>
  );
}

function ContentList({ title, items }) {
  return (
    <section className="min-w-0 overflow-hidden rounded-lg border border-slate-200 bg-white p-4">
      <h2 className="text-sm font-semibold">{title}</h2>
      {items.length === 0 ? <p className="mt-3 text-sm text-slate-600">No collected content is available.</p> : (
        <ul className="mt-3 space-y-2 text-sm">
          {items.map((item) => (
            <li key={item.contentId} className="min-w-0">
              <Link className="block break-words font-medium underline [overflow-wrap:anywhere]" to={`/ugc/admin/content/${item.contentId}`}>{textValue(item.title) || textValue(item.caption) || item.platformContentId}</Link>
              <p className="text-xs text-slate-500">{item.platform} · {item.creator?.displayName || 'Creator unavailable'}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
