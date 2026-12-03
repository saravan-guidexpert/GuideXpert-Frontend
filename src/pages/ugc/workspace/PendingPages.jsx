import { useEffect, useState } from 'react';
import { getUgcAnalyticsOverview } from '../../../utils/adminApi';
import { formatNumber, formatTimestamp } from '../analytics/format';
import { EmptyState } from '../analytics/ui';
import { useUgcWorkspace } from './ugcWorkspaceContext';

const RESERVED = [
  'Genre distribution',
  'Primary and secondary genres',
  'Genre-wise engagement',
  'Classification coverage',
  'Unclassified content',
  'Human review',
  'Genre-wise top content',
];

const COMPARISON = [
  'Multiple creator selection',
  'Platform-aware comparison',
  'Audience comparison',
  'Content performance comparison',
  'Engagement comparison',
  'Posting consistency',
  'Genre performance',
  'AI-generated insights',
];

function ReservedList({ items }) {
  return (
    <ul className="mt-4 grid gap-2 sm:grid-cols-2">
      {items.map((item) => (
        <li key={item} className="rounded-lg border border-dashed border-slate-300 bg-white px-3 py-3 text-sm text-slate-500">{item}</li>
      ))}
    </ul>
  );
}

export default function PendingPages({ page }) {
  const workspace = useUgcWorkspace();
  const [overview, setOverview] = useState(null);

  useEffect(() => {
    if (page !== 'reports' && page !== 'sync' && page !== 'settings') return undefined;
    let active = true;
    getUgcAnalyticsOverview().then((result) => {
      if (active && result.success) setOverview(result.data.overview);
    });
    return () => {
      active = false;
    };
  }, [page]);

  if (page === 'missing') return <EmptyState message="This UGC page does not exist." />;

  if (page === 'genres') {
    return (
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="text-lg font-semibold">Genre analytics is not available</h2>
        <p className="mt-2 text-sm text-slate-600">AI classification has not been enabled. Content categorization is a derived use and stays unavailable until YouTube approves it. No genre has been assigned.</p>
        <ReservedList items={RESERVED} />
      </section>
    );
  }

  if (page === 'comparisons') {
    return (
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="text-lg font-semibold">AI comparison is not available</h2>
        <p className="mt-2 text-sm text-slate-600">This workspace does not call a model and does not generate recommendations.</p>
        <ReservedList items={COMPARISON} />
      </section>
    );
  }

  if (page === 'sync') {
    const live = workspace?.status?.liveSyncAvailable === true;
    return (
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="text-lg font-semibold">Synchronization</h2>
        <p className="mt-2 text-sm text-slate-600">{live ? 'Live synchronization is enabled on the server.' : 'Live synchronization is disabled. No sync, refresh, or retry action is available.'}</p>
        <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
          <div><dt className="text-slate-500">Latest stored observation</dt><dd>{formatTimestamp(overview?.latestObservedAt)}</dd></div>
          <div><dt className="text-slate-500">Collected content</dt><dd>{overview ? formatNumber(overview.collectedContent) : 'Loading'}</dd></div>
        </dl>
        <p className="mt-4 text-sm text-slate-500">Account synchronization history is not exposed here. Pending, failed, and historical sync rows will appear only after a read-only operations feed exists.</p>
      </section>
    );
  }

  if (page === 'reports') {
    return (
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="text-lg font-semibold">Reports</h2>
        <p className="mt-2 text-sm text-slate-600">Downloads are not available. The figures below are the current read-only overview.</p>
        {overview ? (
          <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
            <div><dt className="text-slate-500">Active creators</dt><dd>{formatNumber(overview.activeCreators)}</dd></div>
            <div><dt className="text-slate-500">Instagram accounts</dt><dd>{formatNumber(overview.instagramAccounts)}</dd></div>
            <div><dt className="text-slate-500">YouTube channels</dt><dd>{formatNumber(overview.youtubeAccounts)}</dd></div>
            <div><dt className="text-slate-500">Collected content</dt><dd>{formatNumber(overview.collectedContent)}</dd></div>
          </dl>
        ) : <p className="mt-4 text-sm text-slate-500">Loading the stored summary.</p>}
        <p className="mt-4 text-sm text-slate-600">{overview?.audience?.note}</p>
      </section>
    );
  }

  const status = workspace?.status;
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5">
      <h2 className="text-lg font-semibold">Workspace settings</h2>
      <p className="mt-2 text-sm text-slate-600">These values come from the server status. This page does not change them.</p>
      <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
        <div><dt className="text-slate-500">Module</dt><dd>{status?.enabled ? 'Enabled' : 'Disabled'}</dd></div>
        <div><dt className="text-slate-500">Mode</dt><dd>{status?.mode || 'metadata-only'}</dd></div>
        <div><dt className="text-slate-500">Classification</dt><dd>{status?.classificationAvailable ? 'Available' : 'Not available'}</dd></div>
        <div><dt className="text-slate-500">Live synchronization</dt><dd>{status?.liveSyncAvailable ? 'Available' : 'Not available'}</dd></div>
      </dl>
    </section>
  );
}
