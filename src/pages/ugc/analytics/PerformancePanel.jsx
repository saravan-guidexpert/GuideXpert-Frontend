import OriginalLinkActions from '../OriginalLink.jsx';

function numberText(value) {
  if (value == null || Number.isNaN(Number(value))) return 'Missing';
  return String(value);
}

function deltaText(delta) {
  if (!delta || delta.status === 'unavailable' || delta.absolute == null) return 'Missing';
  if (delta.change === 'unchanged') return '0';
  return String(delta.absolute);
}

export default function PerformancePanel({ data, loading, error, title = 'Historical performance' }) {
  if (loading) return <section className="rounded-lg border border-slate-200 bg-white p-4" role="status">Loading stored performance</section>;
  if (error) return <section className="rounded-lg border border-slate-200 bg-white p-4" role="alert">{error}</section>;
  if (!data || data.status === 'unavailable') {
    return <section className="rounded-lg border border-slate-200 bg-white p-4">No stored comparison is available for this range.</section>;
  }
  if (data.withheld) {
    return <section className="rounded-lg border border-slate-200 bg-white p-4">Derived YouTube performance stays withheld.</section>;
  }
  const sync = data.latestSyncReport;
  const rows = data.content || data.series || [];
  return (
    <section className="space-y-4 rounded-lg border border-slate-200 bg-white p-4" aria-label={title}>
      {data.fixture ? <p className="rounded bg-amber-50 px-3 py-2 text-sm text-amber-950">{data.label}</p> : null}
      <header>
        <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
        <p className="mt-1 text-xs text-slate-500">Times are stored in UTC and shown for Asia/Kolkata. Missing metrics stay missing.</p>
      </header>
      {sync ? (
        <dl className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <div><dt className="text-slate-500">Latest successful sync</dt><dd>{sync.window || 'Stored'} · {sync.elapsedHours == null ? 'Missing' : `${sync.elapsedHours}h elapsed`}</dd></div>
          <div><dt className="text-slate-500">Follower delta</dt><dd>{deltaText(sync.followerDelta)}</dd></div>
          <div><dt className="text-slate-500">Matched sample</dt><dd>{numberText(sync.matchedSample)}</dd></div>
          <div><dt className="text-slate-500">New vs older discoveries</dt><dd>{numberText(sync.newlyDiscovered)} new · {numberText(sync.previouslyObservedMissing)} outside the latest sample</dd></div>
          <div><dt className="text-slate-500">Like / comment / view deltas</dt><dd>{numberText(sync.likeDelta)} / {numberText(sync.commentDelta)} / {numberText(sync.viewDelta)}</dd></div>
          {sync.failedAttemptKeptHistory ? <div className="sm:col-span-2"><dt className="text-slate-500">Later attempt</dt><dd>A failed or cancelled attempt does not erase the last successful sync.</dd></div> : null}
        </dl>
      ) : null}
      {data.account ? (
        <p className="text-sm text-slate-700">
          Followers {deltaText(data.account.followers)}. Following {deltaText(data.account.following)}. Provider-reported posts {deltaText(data.account.posts)}.
          {data.boundaries?.elapsedHours != null ? ` Elapsed ${data.boundaries.elapsedHours} hours.` : ''}
        </p>
      ) : null}
      {data.coverage ? (
        <p className="text-sm text-slate-600">
          Coverage {data.coverage.completeness}. Matched {data.coverage.matchedCount}. Newly discovered {data.coverage.newlyDiscovered}. Missing from the latest sample {data.coverage.absentFromLatestSample}. {data.coverage.note}
          {data.coverage.warning ? ' The five-item sample may not include every new post. No extra collection was requested.' : ''}
        </p>
      ) : null}
      {data.engagement ? (
        <div className="grid gap-3 text-sm sm:grid-cols-2">
          <p>Follower-based engagement {data.engagement.followerBased?.latest?.status === 'present' ? data.engagement.followerBased.latest.mean : 'Missing'}. Trend {data.engagement.followerBased?.trend?.status === 'present' ? `${data.engagement.followerBased.trend.percentagePoints} percentage points` : data.engagement.followerBased?.trend?.status || 'Missing'}.</p>
          <p>View-based engagement {data.engagement.viewBased?.latest?.status === 'present' ? data.engagement.viewBased.latest.mean : 'Missing'}. These two rates are not combined into one ranking.</p>
        </div>
      ) : null}
      {Array.isArray(data.content) ? (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="text-slate-500">
                <th className="py-2 pr-3">Content</th>
                <th className="py-2 pr-3">Likes</th>
                <th className="py-2 pr-3">Comments</th>
                <th className="py-2 pr-3">Views</th>
                <th className="py-2 pr-3">View velocity</th>
                <th className="py-2">Momentum</th>
              </tr>
            </thead>
            <tbody>
              {data.content.map((row) => (
                <tr key={row.contentId} className="border-t border-slate-100">
                  <td className="py-2 pr-3">
                    {row.platformContentId}
                    {' '}
                    <OriginalLinkActions variant="text" permalink={row.permalink} platform={row.platform} format={row.format} />
                    {row.stale ? ' · Not in the latest sample. Not monitored.' : ''}
                    {row.collaborator ? ' · Collaborator, not owned.' : ''}
                    {row.discovery?.classification === 'previously_published_newly_sampled' ? ' · Older post newly sampled.' : ''}
                    {row.discovery?.recentlyPublished ? ' · Recently published.' : ''}
                  </td>
                  <td className="py-2 pr-3">{deltaText(row.likes)}</td>
                  <td className="py-2 pr-3">{deltaText(row.comments)}</td>
                  <td className="py-2 pr-3">{deltaText(row.views)}</td>
                  <td className="py-2 pr-3">{row.viewVelocity?.status === 'present' ? `${row.viewVelocity.perHour}/h over ${row.viewVelocity.elapsedHours}h` : 'Missing'}</td>
                  <td className="py-2">{row.momentum?.state || 'insufficient_data'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      {data.momentum ? (
        <p className="text-sm text-slate-700">
          Momentum {data.momentum.state}. Latest view velocity {data.viewVelocity?.status === 'present' ? `${data.viewVelocity.perHour} per hour over ${data.viewVelocity.elapsedHours} hours` : 'Missing'}.
        </p>
      ) : null}
      {Array.isArray(data.series) ? (
        <ul className="text-sm text-slate-700">
          {data.series.map((point) => (
            <li key={point.observedAt}>
              {point.observedAt}: views {point.views?.availability === 'present' || point.views?.availability === 'zero' ? point.views.value : 'Missing'}
            </li>
          ))}
        </ul>
      ) : null}
      <ul className="space-y-2 text-sm text-slate-700">
        {(data.insights || []).map((insight) => <li key={insight.id}>{insight.text}</li>)}
      </ul>
    </section>
  );
}
