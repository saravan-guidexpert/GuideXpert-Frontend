import { Link } from 'react-router-dom';
import { LuArrowUpRight, LuBadgeCheck, LuChartNoAxesColumn, LuDatabase, LuLock } from 'react-icons/lu';
import { availableCount, coverageCount, formatCompactNumber, formatNumber, formatTimestamp, textValue } from '../analytics/format';
import './youtubePlatformOverview.css';

const count = (value) => Number.isFinite(value) ? formatNumber(value) : 'Unavailable';
const metric = (field) => ['present', 'zero'].includes(field?.availability) && Number.isFinite(field.value) ? field.value : null;
const stamp = (value, zone) => value ? formatTimestamp(value, zone) : 'Unavailable';

export function YouTubePlatformKpiGrid({ overview, timezone, onRetry }) {
  if (!overview) return <div className="ytp-kpi-loading ugc-skel" role="status" aria-label="Loading YouTube platform totals" />;
  const data = overview.data?.youtubeOverview;
  if (!overview.success || !data) {
    return <section className="ytp-panel" role="status">
      <h2>YouTube platform totals unavailable</h2>
      <button type="button" className="ugc-btn" onClick={onRetry}>Retry platform totals</button>
    </section>;
  }
  const policy = overview.data.youtubePolicy;
  const approval = policy?.derivedAnalytics === 'approved' ? 'Approved'
    : policy?.derivedAnalytics === 'approval_pending' ? 'Pending' : 'Unavailable';
  const rows = [
    ['Connected channels', count(data.connectedChannels), 'Active tracked channels'],
    ['Verified channels', count(data.verifiedChannels), 'Identity verified in GuideXpert'],
    ['Collected videos', count(data.collectedVideos), 'Distinct videos with retained observations'],
    ['Reported videos', count(data.reportedVideos), count(data.reportingChannels) + ' channels with lifetime counts'],
    ['Channels with samples', count(data.channelsWithSamples) + ' of ' + count(data.connectedChannels), 'At least one retained video'],
    ['Views available', count(data.videosWithViews) + ' of ' + count(data.collectedVideos), count(data.channelsWithViews) + ' channels with video views'],
    ['Latest observation', stamp(data.latestObservedAt, timezone), timezone],
    ['Derived analytics', approval, 'YouTube approval status'],
  ];
  return (
    <section className="ytp-platform" aria-label="YouTube platform totals">
      <div className="ytp-section-title"><LuDatabase aria-hidden="true" /><h2>Platform overview</h2></div>
      <dl className="ytp-kpis">
        {rows.map(([label, value, note]) => (
          <div key={label}><dt>{label}</dt><dd>{value}</dd><dd className="ytp-note">{note}</dd></div>
        ))}
      </dl>
    </section>
  );
}

export function AnalyticsAvailability({ items, report }) {
  const overview = report.accountOverview;
  const raw = ['subscribers', 'totalViews', 'contentCount'].some((key) => metric(overview.providerReported?.[key]) != null);
  const identity = Boolean(textValue(overview.profile?.displayName) || textValue(overview.profile?.handle));
  const blockedHistory = items.includes('Historical growth analytics.');
  const history = report.growth?.account?.subscribers;
  const availability = [
    ['Channel identity', identity ? 'Available' : 'Unavailable'],
    ['Raw channel statistics', raw ? 'Available' : 'Unavailable'],
    ['Derived performance', items.length ? 'Pending approval' : report.policy?.derivedAnalytics === 'approved' || report.youtubePolicy?.derivedAnalytics === 'approved' ? 'Approved' : 'Availability varies'],
    ['Subscriber history', blockedHistory ? 'Restricted' : history?.observations > 1 ? 'Available' : 'Insufficient history'],
  ];
  return (
    <section className="ytp-panel" aria-label="Analytics availability">
      <div className="ytp-section-title"><LuLock aria-hidden="true" /><h2>Analytics availability</h2></div>
      {items.length > 0 && <p>Derived performance metrics are currently withheld.</p>}
      <dl className="ytp-availability">
        {availability.map(([label, status]) => (
          <div key={label}><dt>{label}</dt><dd data-availability={status}>{status}</dd></div>
        ))}
      </dl>
      {items.length > 0 && <details>
        <summary>View analytics availability</summary>
        <ul>{items.map((item) => <li key={item}>{item}</li>)}</ul>
      </details>}
    </section>
  );
}

function CoverageBar({ value, max, label }) {
  if (!Number.isFinite(value) || !Number.isFinite(max) || max <= 0 || value < 0 || value > max) return null;
  const percentage = value / max * 100;
  return (
    <span className="ytp-track" role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={max}
      aria-valuenow={value} aria-valuetext={count(value) + ' of ' + count(max)}>
      <i style={{ width: percentage + '%' }} />
    </span>
  );
}

export function CollectionIntelligence({ report, timezone }) {
  const collected = report.accountOverview?.collected?.tracked;
  const published = report.posting?.latestPublishedAt;
  const observed = report.accountOverview?.observation?.latestObservedAt;
  const coverage = report.dataQuality?.metrics?.views;
  const available = coverage ? availableCount(coverage) : null;
  const eligible = coverage ? coverageCount(coverage) : null;
  const zone = report.posting?.timezone || timezone;
  return (
    <section className="ytp-panel" aria-label="Collection intelligence">
      <div className="ytp-section-title"><LuDatabase aria-hidden="true" /><h2>Collection intelligence</h2></div>
      <dl className="ytp-collection">
        <div><dt>Collected sample</dt><dd>{collected == null ? 'Unavailable' : count(collected) + ' videos'}</dd></div>
        <div><dt>View coverage</dt><dd>{coverage ? count(available) + ' of ' + count(eligible) : 'Unavailable'}</dd>
          <dd><CoverageBar value={available} max={eligible} label="Videos with a recorded view count" /></dd></div>
        <div><dt>Latest sample publication</dt><dd>{stamp(published, zone)}</dd></div>
        <div><dt>Latest stored observation</dt><dd>{stamp(observed, zone)}</dd></div>
      </dl>
      <p>{zone} · Coverage describes the retained sample. {report.performance?.topPerforming?.status === 'withheld' ? 'Ranking requires approval.' : 'Ranking requires an eligible recorded metric.'}</p>
    </section>
  );
}

function nameOf(row) {
  return textValue(row.account.displayName) || row.creator.displayName || 'Tracked channel';
}

export function PlatformSummaryCharts({ rows }) {
  const max = Math.max(0, ...rows.map(({ account }) => account.collected ?? 0));
  const available = rows.some(({ account }) => Number.isFinite(account.collected));
  return (
    <section className="ytp-panel" aria-label="Platform collection charts">
      <div className="ytp-section-title"><LuChartNoAxesColumn aria-hidden="true" /><h2>Collection by channel</h2></div>
      <p>Stored sample counts and provider-reported lifetime videos for channels on this directory page.</p>
      {available ? <ul className="ytp-bars">{rows.map((row) => {
        const collected = row.account.collected;
        const reported = metric(row.account.providerReportedContentCount);
        return <li key={row.account.accountId}>
          <div><strong>{nameOf(row)}</strong><span>{count(collected)} collected</span></div>
          <CoverageBar value={collected} max={max} label={'Collected videos for ' + nameOf(row) + ' relative to the largest sample on this page'} />
          <small>{reported == null ? 'Reported count unavailable' : count(reported) + ' reported lifetime videos'}</small>
        </li>;
      })}</ul> : <p className="ytp-empty">Collection counts are unavailable for these channels.</p>}
    </section>
  );
}

export function TrackedYouTubeChannels({ rows, selectedId, timezone, onSelect, search }) {
  return (
    <section className="ytp-panel" aria-label="Tracked YouTube channels">
      <h2>Tracked YouTube channels</h2>
      <table className="ytp-table">
        <thead><tr>{['Channel', 'Subscribers', 'Collected / reported', 'Verification', 'Latest observation', 'Actions'].map((label) => <th scope="col" key={label}>{label}</th>)}</tr></thead>
        <tbody>{rows.map((row) => {
          const { account } = row;
          const selected = account.accountId === selectedId;
          const subscribers = metric(account.subscribers);
          return <tr key={account.accountId} data-selected={selected || undefined}>
            <th scope="row"><strong>{nameOf(row)}</strong>{textValue(account.handle) && <small>{textValue(account.handle)}</small>}</th>
            <td data-label="Subscribers" title={count(subscribers)}>{subscribers == null ? 'Unavailable' : formatCompactNumber(subscribers)}</td>
            <td data-label="Collected / reported">{count(account.collected)} / {count(metric(account.providerReportedContentCount))}</td>
            <td data-label="Verification">{account.identityStatus === 'verified' ? <><LuBadgeCheck aria-hidden="true" /> Verified</> : account.identityStatus === 'pending_verification' ? 'Pending' : 'Unavailable'}</td>
            <td data-label="Latest observation">{stamp(account.lastObservedAt, timezone)}</td>
            <td data-label="Actions"><div className="ytp-actions">
              <button type="button" aria-label={'Select ' + nameOf(row) + ' for spotlight'} className="ugc-btn" onClick={() => onSelect(account.accountId)} disabled={selected}>{selected ? 'Selected' : 'Select'}</button>
              <Link to={'/ugc/admin/accounts/' + account.accountId + (search ? '?' + search : '')} aria-label={'Open analytics for ' + nameOf(row)}><LuArrowUpRight aria-hidden="true" /></Link>
            </div></td>
          </tr>;
        })}</tbody>
      </table>
    </section>
  );
}
