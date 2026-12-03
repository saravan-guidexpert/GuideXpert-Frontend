import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { getUgcComparison, listUgcAnalyticsCreators } from '../../../utils/adminApi';
import { formatNumber, formatPercent, formatTimestamp, textValue } from './format';
import { GroupedBars, DistributionChart } from './charts';
import { ErrorState } from './ui';
import YouTubePolicyNotice from './YouTubePolicyNotice';

const FILTER_KEYS = ['platform', 'ownership', 'format', 'from', 'to', 'cutoff', 'tz'];

function engagementText(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 'Unavailable';
  return `${new Intl.NumberFormat('en-US', { maximumFractionDigits: 4 }).format(value)}%`;
}

function metricText(metric, percent) {
  if (!metric) return 'Unavailable';
  if (metric.status === 'withheld') return 'Approval pending';
  if (metric.status === 'unsupported') return 'Unsupported';
  if (metric.status === 'missing') return 'Missing';
  if (metric.status === 'insufficient_data') return 'Insufficient data';
  if (metric.value == null) return metric.reason === 'multiple_accounts_are_not_combined' ? 'Not combined' : 'Unavailable';
  return percent ? engagementText(metric.value) : formatNumber(metric.value);
}

function subjectToken(type, id) {
  return `${type}:${id}`;
}

function parseSubjects(value) {
  return String(value || '').split(',').map((item) => item.trim()).filter(Boolean);
}

function columnLabel(subject, account) {
  const handle = textValue(account.handle);
  const identity = handle ? (handle.startsWith('@') ? handle : `@${handle}`) : account.id;
  const platform = account.platform === 'youtube' ? 'YouTube' : 'Instagram';
  return [subject.creator.displayName, platform, identity].filter(Boolean).join(' · ');
}

function columnsOf(report) {
  return (report?.subjects || []).flatMap((subject) => subject.accounts.map((account) => ({
    key: `${subject.key}:${account.id}`,
    subject: subject.key,
    name: columnLabel(subject, account),
    subjectName: subject.creator.displayName,
    platform: account.platform,
    account,
    creatorId: subject.creator.id,
  })));
}

const ROWS = [
  ['Followers', 'followers'],
  ['Following', 'following'],
  ['Subscribers', 'subscribers'],
  ['Provider-reported content', 'providerContentCount'],
  ['Lifetime channel views', 'lifetimeViews'],
  ['Collected content', 'collectedCount'],
  ['Owned content', 'ownedCount'],
  ['Collaborator-associated content', 'collaboratorCount'],
  ['Total observed likes', 'likesTotal'],
  ['Average likes', 'likesAverage'],
  ['Median likes', 'likesMedian'],
  ['Total observed comments', 'commentsTotal'],
  ['Average comments', 'commentsAverage'],
  ['Median comments', 'commentsMedian'],
  ['Observed views', 'viewsTotal'],
  ['Average views', 'viewsAverage'],
  ['Median views', 'viewsMedian'],
  ['Mean follower-based engagement', 'followerMeanEngagement', true],
  ['Cumulative follower interaction ratio', 'followerAggregateEngagement', true],
  ['Mean view-based engagement', 'viewMeanEngagement', true],
  ['Aggregate view-based engagement', 'viewAggregateEngagement', true],
  ['Mean subscriber-based interaction', 'subscriberMeanEngagement', true],
  ['Aggregate subscriber-based interaction', 'subscriberAggregateEngagement', true],
  ['Audience growth', 'followerGrowthAbsolute'],
  ['Subscriber growth', 'subscriberGrowthAbsolute'],
];

function intervalText(metric) {
  if (!metric || metric.status !== 'present' || typeof metric.value !== 'number') return metricText(metric);
  const days = metric.value / 86400000;
  return `${new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 }).format(days)} days`;
}

function statusLabel(status) {
  return String(status || 'missing').replaceAll('_', ' ');
}

export default function ComparisonPage() {
  const [params, setParams] = useSearchParams();
  const subjectKey = params.get('subjects') || '';
  const subjects = parseSubjects(subjectKey);
  const comparisonKey = ['subjects', 'platform', 'ownership', 'format', 'from', 'to', 'cutoff', 'tz'].map((key) => params.get(key) || '').join('|');
  const [draft, setDraft] = useState(() => ({
    platform: params.get('platform') || '',
    ownership: params.get('ownership') || 'associated',
    format: params.get('format') || '',
    from: params.get('from') || '',
    to: params.get('to') || '',
    cutoff: params.get('cutoff') || '',
    tz: params.get('tz') || 'Asia/Kolkata',
    q: params.get('q') || '',
  }));
  const [directory, setDirectory] = useState([]);
  const [searching, setSearching] = useState(false);
  const [report, setReport] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      setSearching(true);
      listUgcAnalyticsCreators({
        q: draft.q || undefined,
        platform: draft.platform || undefined,
        pageSize: 8,
      }, undefined, { signal: controller.signal }).then((result) => {
        if (controller.signal.aborted) return;
        setDirectory(result.success ? result.data.creators || [] : []);
        setSearching(false);
      }).catch((err) => {
        if (err?.name === 'AbortError') return;
        setSearching(false);
      });
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [draft.q, draft.platform]);

  useEffect(() => {
    if (subjects.length < 2) {
      setReport(null);
      setError('');
      setLoading(false);
      return undefined;
    }
    const controller = new AbortController();
    setLoading(true);
    setError('');
    getUgcComparison({
      subjects: subjects.join(','),
      platform: params.get('platform') || undefined,
      ownership: params.get('ownership') || undefined,
      format: params.get('format') || undefined,
      publishedFrom: params.get('from') || undefined,
      publishedTo: params.get('to') || undefined,
      observedAt: params.get('cutoff') || undefined,
      timezone: params.get('tz') || undefined,
    }, undefined, { signal: controller.signal     }).then((result) => {
      if (controller.signal.aborted || result.aborted) return;
      setLoading(false);
      if (!result.success) {
        setReport(null);
        setError(result.message || 'The comparison could not be loaded.');
        return;
      }
      setReport(result.data);
    }).catch((err) => {
      if (err?.name === 'AbortError') return;
      setLoading(false);
      setError('The comparison could not be loaded.');
    });
    return () => controller.abort();
  }, [comparisonKey, subjectKey]);

  function write(patch) {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([key, value]) => {
      if (value == null || value === '') next.delete(key);
      else next.set(key, value);
    });
    setParams(next);
  }

  function addSubject(token) {
    if (subjects.includes(token) || subjects.length >= 5) return;
    write({ subjects: [...subjects, token].join(',') });
  }

  function applyFilters(event) {
    event.preventDefault();
    write({
      platform: draft.platform,
      ownership: draft.ownership,
      format: draft.format,
      from: draft.from,
      to: draft.to,
      cutoff: draft.cutoff,
      tz: draft.tz,
      q: draft.q,
    });
  }

  const columns = useMemo(() => columnsOf(report), [report]);
  const search = params.toString();
  const chartRows = columns.map((column) => ({
    label: column.name.split(' · ').slice(1).join(' ') || column.name,
    likes: column.account.metrics.likesTotal.value,
    comments: column.account.metrics.commentsTotal.value,
    views: column.account.metrics.viewsTotal.value,
  }));

  return (
    <div className="ugc-page ugc-compare">
      <header className="ugc-compare-head">
        <p className="ugc-kicker">Comparison</p>
        <h1>Compare influencers</h1>
        <p>Compare stored audience and content metrics. Calculated YouTube comparisons stay unavailable until derived analytics are approved. This page does not call a model.</p>
      </header>
      <YouTubePolicyNotice policy={report?.youtubePolicy} />

      <form className="ugc-panel ugc-compare-filters" onSubmit={applyFilters}>
        <label>Search
          <input aria-label="Search by name or handle" value={draft.q} onChange={(event) => setDraft({ ...draft, q: event.target.value })} placeholder="Name or handle" />
        </label>
        <label>Platform
          <select value={draft.platform} onChange={(event) => setDraft({ ...draft, platform: event.target.value })}>
            <option value="">All</option>
            <option value="instagram">Instagram</option>
            <option value="youtube">YouTube</option>
          </select>
        </label>
        <label>Ownership
          <select value={draft.ownership} onChange={(event) => setDraft({ ...draft, ownership: event.target.value })}>
            <option value="associated">Associated</option>
            <option value="owned">Owned</option>
            <option value="collaborator">Collaborator</option>
          </select>
        </label>
        <label>Format
          <select value={draft.format} onChange={(event) => setDraft({ ...draft, format: event.target.value })}>
            <option value="">Any</option>
            <option value="image">Image</option>
            <option value="carousel">Carousel</option>
            <option value="video">Video</option>
            <option value="reel">Reel</option>
          </select>
        </label>
        <label>From<input type="date" value={draft.from ? draft.from.slice(0, 10) : ''} onChange={(event) => setDraft({ ...draft, from: event.target.value ? `${event.target.value}T00:00:00.000Z` : '' })} /></label>
        <label>To<input type="date" value={draft.to ? draft.to.slice(0, 10) : ''} onChange={(event) => setDraft({ ...draft, to: event.target.value ? `${event.target.value}T23:59:59.999Z` : '' })} /></label>
        <label>Cutoff<input type="date" value={draft.cutoff ? draft.cutoff.slice(0, 10) : ''} onChange={(event) => setDraft({ ...draft, cutoff: event.target.value ? `${event.target.value}T23:59:59.999Z` : '' })} /></label>
        <label>Timezone<input value={draft.tz} onChange={(event) => setDraft({ ...draft, tz: event.target.value })} /></label>
        <div className="ugc-compare-actions">
          <button className="ugc-btn" type="submit">Apply filters</button>
          <button className="ugc-btn" type="button" onClick={() => { setDraft({ platform: '', ownership: 'associated', format: '', from: '', to: '', cutoff: '', tz: 'Asia/Kolkata', q: '' }); write(Object.fromEntries(FILTER_KEYS.map((key) => [key, '']))); }}>Reset</button>
        </div>
      </form>

      <section className="ugc-panel" aria-label="Creator selection">
        <div className="ugc-section-head"><h2>Select subjects</h2><p>{searching ? 'Searching stored creators.' : 'Choose two to five creators or accounts.'}</p></div>
        <ul className="ugc-compare-results">
          {directory.map((creator) => (
            <li key={creator.creatorId}>
              <div>
                <strong>{creator.displayName}</strong>
                <button type="button" className="ugc-btn" aria-label={`Add ${creator.displayName}`} disabled={subjects.includes(subjectToken('creator', creator.creatorId)) || subjects.length >= 5} onClick={() => addSubject(subjectToken('creator', creator.creatorId))}>Add creator</button>
              </div>
              <ul>
                {(creator.accounts || []).map((account) => {
                  const token = subjectToken('account', account.accountId);
                  const audience = account.platform === 'youtube' ? account.subscribers : account.followers;
                  return (
                    <li key={account.accountId}>
                      <span>{account.platform} · {textValue(account.handle) || account.accountId}</span>
                      <span>{audience?.availability === 'present' ? formatNumber(audience.value) : 'Audience unavailable'}</span>
                      <span>{formatTimestamp(account.lastObservedAt, draft.tz)}</span>
                      <button type="button" className="ugc-btn" aria-label={`Add ${account.platform} ${textValue(account.handle) || account.accountId}`} disabled={subjects.includes(token) || subjects.length >= 5} onClick={() => addSubject(token)}>Add account</button>
                    </li>
                  );
                })}
              </ul>
            </li>
          ))}
        </ul>
        <div className="ugc-compare-selected" aria-live="polite">
          {subjects.length === 0 ? <p>No subjects selected.</p> : subjects.map((token) => (
            <button key={token} type="button" className="ugc-btn" onClick={() => write({ subjects: subjects.filter((item) => item !== token).join(',') })}>Remove {token}</button>
          ))}
          <button type="button" className="ugc-btn" onClick={() => write({ subjects: '' })} disabled={subjects.length === 0}>Clear selection</button>
        </div>
        {subjects.length < 2 ? <p>Select at least two subjects before a comparison is requested.</p> : null}
      </section>

      {import.meta.env.DEV && params.get('fixture') === 'layout' ? (
        <section className="ugc-panel" aria-label="Fixture layout">
          <h2>Fixture layout</h2>
          <p>These five columns are disposable fixture data. They are not stored validation records and are not used in the comparison above.</p>
          <div className="ugc-compare-scroll">
            <table className="ugc-compare-table">
              <thead>
                <tr>
                  <th scope="col">Metric</th>
                  {['Fixture A · Instagram · @fixture.a', 'Fixture B · YouTube · @fixture.b', 'Fixture C · Instagram · @fixture.c', 'Fixture D · YouTube · @fixture.d', 'Fixture E · Instagram · @fixture.e'].map((name) => <th scope="col" key={name}>{name}</th>)}
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th scope="row">Fixture likes</th>
                  {[12, 18, 7, 25, 4].map((value) => <td key={value}>{value}</td>)}
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {loading ? <div className="ugc-panel ugc-compare-skeleton" role="status">Loading comparison</div> : null}
      {error ? <ErrorState message={error} /> : null}

      {report ? (
        <>
          <section className="ugc-compare-cards" aria-label="Selected creators">
            {columns.map((column) => (
              <article key={column.key} className="ugc-panel">
                <h2>{column.subjectName}</h2>
                <p>{column.name}</p>
                <p>Observed {formatTimestamp(column.account.observedAt, params.get('tz') || 'Asia/Kolkata')}</p>
                <Link to={`/ugc/admin/creators/${column.creatorId}${search ? `?${search}` : ''}`}>Open creator</Link>
              </article>
            ))}
          </section>

          <section className="ugc-panel">
            <h2>Comparison</h2>
            <div className="ugc-compare-scroll">
              <table className="ugc-compare-table">
                <thead>
                  <tr>
                    <th scope="col">Metric</th>
                    {columns.map((column) => <th scope="col" key={column.key}>{column.name}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {ROWS.map(([label, key, percent]) => (
                    <tr key={key}>
                      <th scope="row">{label}</th>
                      {columns.map((column) => {
                        const metric = column.account.metrics[key];
                        return (
                          <td key={column.key}>
                            {metricText(metric, percent)}
                            {metric?.contributingCount != null ? <small>{metric.contributingCount} contributing</small> : null}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="ugc-compare-charts" aria-label="Performance charts">
            <GroupedBars title="Observed likes" note="Like counts only. Partial samples are not a ranking." rows={chartRows} series={[{ key: 'likes', name: 'Likes', color: '#9f1239' }]} />
            <GroupedBars title="Observed comments" note="Comment counts only." rows={chartRows} series={[{ key: 'comments', name: 'Comments', color: '#44403c' }]} />
            <GroupedBars title="Observed views" note="View counts only. Missing views are omitted, not drawn as zero." rows={chartRows.map((row) => ({ ...row, views: row.views }))} series={[{ key: 'views', name: 'Views', color: '#0f766e' }]} />
          </section>

          <section className="ugc-panel">
            <h2>Engagement and comparability</h2>
            <p>Follower-based and view-based rates use different denominators and are not ranked against each other.</p>
            <ul className="ugc-compare-pairs">
              {(report.pairs || []).filter((pair) => ['followerMeanEngagement', 'viewMeanEngagement', 'viewAggregateEngagement', 'likesAverage'].includes(pair.metricId)).map((pair) => (
                <li key={`${pair.metricId}:${pair.left.subject}:${pair.right.subject}`}>
                  <strong>{pair.definition.label}</strong>
                  <span>{statusLabel(pair.comparability)}</span>
                  <span>{pair.definition.formula}</span>
                  {pair.reasons.length ? <span>{pair.reasons.join(', ').replaceAll('_', ' ')}</span> : null}
                </li>
              ))}
            </ul>
            <p>Overall ranking: {report.rankings?.overall?.status || 'unsupported'}. {report.rankings?.overall?.reason}</p>
          </section>

          <section className="ugc-panel">
            <h2>Publishing activity</h2>
            <p>Hour and weekday counts describe the collected sample. They are not a recommended posting time.</p>
            {columns.map((column) => (
              <div key={column.key}>
                <h3>{column.name}</h3>
                <p>Latest publication {formatTimestamp(column.account.posting.latestPublishedAt, params.get('tz') || 'Asia/Kolkata')}. Sample label: {column.account.posting.label}.</p>
                <p>Observed posting frequency {metricText(column.account.metrics.postsPerDay)}. Average interval {intervalText(column.account.metrics.averageIntervalMs)}. Coverage {column.account.coverage?.ratio == null ? 'not reported' : formatNumber(column.account.coverage.ratio)}.</p>
                <DistributionChart title={`${column.name} weekdays`} rows={column.account.posting.weekdayDistribution} label="Posts" />
              </div>
            ))}
          </section>

          <section className="ugc-panel">
            <h2>Historical growth</h2>
            <p>Only stored observations are shown. A single snapshot cannot produce a growth percentage.</p>
            <ul>
              {columns.map((column) => (
                <li key={column.key}>{column.name}: follower growth {metricText(column.account.metrics.followerGrowthAbsolute)}, subscriber growth {metricText(column.account.metrics.subscriberGrowthAbsolute)}.</li>
              ))}
            </ul>
          </section>

          <section className="ugc-panel">
            <h2>Format and duration</h2>
            {columns.map((column) => (
              <p key={column.key}>
                {column.name}: {(column.account.formats || []).length
                  ? column.account.formats.map((row) => `${row.format} ${row.count}`).join(', ')
                  : 'Format distribution unavailable'}.
                {' '}Duration contributing items {column.account.duration?.contributingCount ?? 0}. Average duration {column.account.duration?.average == null ? 'Unavailable' : `${formatNumber(column.account.duration.average)} seconds`}.
              </p>
            ))}
          </section>

          <section className="ugc-panel">
            <h2>Shared content</h2>
            <p>Shared content is not independent evidence for each creator. An owner-id difference is not treated as a verified collaboration.</p>
            {report.sharedContent?.contentIds?.length ? (
              <ul>
                {report.sharedContent.contentIds.map((id) => (
                  <li key={id}><Link to={`/ugc/admin/content/${id}${search ? `?${search}` : ''}`}>{id}</Link></li>
                ))}
              </ul>
            ) : <p>No shared content in this comparison.</p>}
          </section>

          <section className="ugc-panel">
            <h2>Data quality</h2>
            <ul>
              {(report.warnings || []).map((warning) => <li key={warning.code}>{warning.message}</li>)}
            </ul>
          </section>

          <section className="ugc-panel" aria-label="Deterministic insights">
            <h2>Deterministic insights</h2>
            <ul>
              {(report.insights || []).map((insight) => (
                <li key={insight.id}><span>Data-derived</span> {insight.statement} <small>Metrics: {insight.metricIds.join(', ')}</small></li>
              ))}
            </ul>
          </section>

          <section className="ugc-panel">
            <h2>Genre analytics</h2>
            {report.genres?.availability === 'present' ? <p>Stored classifications are available for this comparison.</p> : <p>Genre classification is unavailable. No genre chart is shown.</p>}
          </section>

          <section className="ugc-panel">
            <h2>AI insights</h2>
            <p>AI-generated analysis is currently unavailable. {report.aiInsights?.reason}</p>
          </section>
        </>
      ) : null}
    </div>
  );
}
