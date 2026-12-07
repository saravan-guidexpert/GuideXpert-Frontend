import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  LuArrowUpRight,
  LuBadgeCheck,
  LuClapperboard,
  LuGalleryHorizontal,
  LuImage,
  LuInstagram,
  LuPlus,
  LuVideo,
  LuYoutube,
} from 'react-icons/lu';
import { availableCount, coverageCount, formatNumber, formatPercent, formatTimestamp, metricText, textValue } from './format';
import GenreCoverage from './GenreCoverage';
import {
  CollectionSyncSection,
  ConnectedAccountsSection,
  CreatorSettingsSection,
  GenreIntelligenceSection,
} from './CreatorManagementPanels';
import InfluencerOnboarding from '../InfluencerOnboarding';
import OriginalLinkActions from '../OriginalLink.jsx';
import { resolveThumbnail } from '../originalLink.js';
import { shortWhen, TRACKING_LABELS } from '../influencers/constants';
import { FALLBACK_GENRES, genreName, shortDate, stateLabel } from './genre/constants';
import './creatorIntelligence.css';

const SECTIONS = [
  ['overview', 'Overview'],
  ['accounts', 'Connected Accounts'],
  ['content', 'Content Performance'],
  ['growth', 'Audience Growth'],
  ['engagement', 'Engagement'],
  ['posting', 'Posting Activity'],
  ['formats', 'Content Formats'],
  ['genres', 'Genre Intelligence'],
  ['collection', 'Collection & Sync'],
  ['settings', 'Settings'],
];
const ANALYTICS_SECTIONS = new Set(['overview', 'content', 'growth', 'engagement', 'posting', 'formats', 'genres']);
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const FORMATS = ['image', 'carousel', 'video', 'reel'];

function initials(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'C';
  return `${parts[0][0] || ''}${parts[1]?.[0] || ''}`.toUpperCase();
}

function formatLabel(format) {
  const label = String(format || '').replace(/[_-]+/g, ' ').trim();
  if (!label || label === 'unknown') return 'Unknown format';
  return label.charAt(0).toUpperCase() + label.slice(1);
}

const GENRE_TAXONOMY = FALLBACK_GENRES.map(([id, name]) => ({ id, name }));

function postTitle(item) {
  const classification = item.classification?.availability === 'present' ? item.classification : null;
  const classified = classification?.contentTitle ? String(classification.contentTitle).trim() : '';
  if (classified) return { text: classified, source: 'classification' };
  const stored = textValue(item.title);
  if (stored && !/^[a-f0-9]{24}$/i.test(stored)) return { text: stored, source: 'stored' };
  const caption = textValue(item.caption).replace(/\s+/g, ' ').trim();
  if (caption) return { text: caption.length > 90 ? `${caption.slice(0, 87).trim()}…` : caption, source: 'caption' };
  const format = item.format && item.format !== 'unknown' ? formatLabel(item.format) : '';
  const when = item.publishedAt ? shortDate(item.publishedAt) : '';
  return { text: [format, when].filter(Boolean).join(' · ') || 'Untitled content', source: 'fallback' };
}

function classificationWord(item) {
  const row = item.classification;
  if (!row) return 'Unclassified';
  if (row.status === 'queued' || row.reason === 'queued') return 'Queued';
  if (row.status === 'processing' || row.reason === 'classifying') return 'Classifying';
  if (row.status === 'budget_blocked' || row.reason === 'budget_blocked') return 'Queued';
  if (row.availability !== 'present') return 'Unclassified';
  return stateLabel(row.status || 'classified');
}

function genreWord(item) {
  const row = item.classification;
  if (!row || row.availability !== 'present' || !row.primaryGenre || row.primaryGenre === 'unclassified') return '';
  return genreName(GENRE_TAXONOMY, row.primaryGenre) || '';
}

function recordNote(item) {
  if (item.classification?.reason === 'queued' || item.classification?.status === 'queued') {
    return 'This post is queued for video genre classification. The genre screen shows the live status.';
  }
  if (item.classification?.reason === 'classifying' || item.classification?.status === 'processing') {
    return 'Video genre classification is in progress.';
  }
  if (item.classification?.reason === 'budget_blocked' || item.classification?.status === 'budget_blocked') {
    return 'This post is queued for genre classification and is processed automatically.';
  }
  if (item.classification?.reason === 'awaiting_historical_classification') {
    return 'This historical post is waiting to join the video genre queue.';
  }
  if (!item.classification || item.classification.availability !== 'present') return 'No stored genre classification for this post.';
  return '';
}

function relationshipLabel(value) {
  if (value === 'owned') return 'Owned';
  if (value === 'collaborator') return 'Collaborator-associated';
  return 'Unavailable';
}

function rateText(engagement) {
  const mean = engagement?.meanOfIndividualRates;
  if (mean?.status === 'present' && typeof mean.value === 'number') return formatPercent(mean.value);
  return metricText({ availability: engagement?.status || mean?.status || 'missing' });
}

function filtersModified(filters) {
  return Boolean(
    filters.platform
    || filters.ownership !== 'associated'
    || filters.format
    || filters.publishedFrom
    || filters.publishedTo
    || filters.observedAt
    || filters.sort !== 'likes'
    || filters.timezone !== 'Asia/Kolkata',
  );
}

function PlatformIcon({ platform }) {
  if (platform === 'youtube') return <LuYoutube size={14} aria-hidden="true" />;
  if (platform === 'instagram') return <LuInstagram size={14} aria-hidden="true" />;
  return null;
}

function FormatIcon({ format }) {
  const props = { size: 14, 'aria-hidden': true };
  if (format === 'carousel') return <LuGalleryHorizontal {...props} />;
  if (format === 'reel') return <LuClapperboard {...props} />;
  if (format === 'video') return <LuVideo {...props} />;
  return <LuImage {...props} />;
}

function Profile({ creatorName, creatorRecord, selected, accounts, search, onChange, onLinkAccount }) {
  const overview = selected?.accountOverview;
  const account = overview?.account;
  const profile = overview?.profile;
  const youtube = account?.platform === 'youtube';
  const handle = textValue(profile?.handle) || creatorRecord?.accounts?.[0]?.handle || '';
  const bio = textValue(profile?.biography) || textValue(profile?.description);
  const [bioOpen, setBioOpen] = useState(false);
  const verified = account?.identityStatus === 'verified'
    || (creatorRecord?.accounts || []).some((a) => a.identityStatus === 'verified');

  return (
    <section className="ugc-studio-profile ugc-ci-identity">
      <Link className="ugc-ci-back" to="/ugc/admin/influencers">All influencers</Link>
      <div className="ugc-studio-id">
        <span className="ugc-studio-avatar" aria-hidden="true">{initials(creatorName)}</span>
        <div className="ugc-studio-who">
          <h1>{creatorName}</h1>
          {creatorRecord?.organizationName ? (
            <p className="ugc-detail-org">{creatorRecord.organizationName}</p>
          ) : null}
          {account ? (
            <p className={`ugc-studio-handle is-${youtube ? 'yt' : 'ig'}`}>
              <PlatformIcon platform={account.platform} />
              <span>{handle ? `@${handle.replace(/^@/, '')}` : 'Handle unavailable'}</span>
              <span className="ugc-studio-verify" title="Identity verification stored in GuideXpert. This is not a platform verification badge.">
                {verified ? <LuBadgeCheck size={14} aria-hidden="true" /> : <i className="ugc-studio-dot" aria-hidden="true" />}
                <span>{verified ? 'Verified in GuideXpert' : account.identityStatus === 'pending_verification' ? 'Pending verification' : 'Verification unavailable'}</span>
              </span>
              {creatorRecord?.status === 'archived' ? <span className="ugc-inf-archived-tag">Creator archived</span> : null}
            </p>
          ) : (
            <p className="ugc-studio-handle">
              <span>{(creatorRecord?.accounts || []).length ? `${creatorRecord.accounts.length} connected accounts` : 'No connected social accounts yet'}</span>
              {creatorRecord?.status === 'archived' ? <span className="ugc-inf-archived-tag">Creator archived</span> : null}
            </p>
          )}
          {bio ? (
            <p className={bioOpen ? 'ugc-ci-bio is-open' : 'ugc-ci-bio'}>
              {bio}
              {bio.length > 90 ? (
                <button type="button" onClick={() => setBioOpen((value) => !value)}>{bioOpen ? 'Show less' : 'Show biography'}</button>
              ) : null}
            </p>
          ) : <p className="ugc-ci-bio">No biography stored.</p>}
        </div>
        <div className="ugc-studio-actions">
          {accounts.length > 1 && account ? (
            <label>
              <span className="ugc-sr">Account</span>
              <select value={account.id} onChange={(event) => onChange({ account: event.target.value })}>
                {accounts.map((item) => {
                  const row = item.accountOverview;
                  const name = textValue(row.profile.handle) || row.account.platform;
                  return <option key={row.account.id} value={row.account.id}>{row.account.platform} · {name}</option>;
                })}
              </select>
            </label>
          ) : null}
          {creatorRecord?.status === 'active' ? (
            <button type="button" className="ugc-studio-btn" onClick={onLinkAccount}>
              <LuPlus size={14} aria-hidden="true" /> Link account
            </button>
          ) : null}
          {account?.profileUrl ? <a className="ugc-studio-btn" href={account.profileUrl} target="_blank" rel="noreferrer">View platform profile <LuArrowUpRight size={14} aria-hidden="true" /></a> : null}
          {account ? <Link className="ugc-studio-btn is-primary" to={`/ugc/admin/accounts/${account.id}${search ? `?${search}` : ''}`}>Open account</Link> : null}
        </div>
      </div>
    </section>
  );
}

function ConnectedSummaryCard({ creatorRecord, influencerRows, operationsAccounts, onChange }) {
  const accounts = creatorRecord?.accounts || [];
  if (!accounts.length) return null;
  const infById = new Map((influencerRows || []).map((r) => [r.id, r]));
  const opsById = new Map((operationsAccounts || []).map((r) => [r.accountId, r]));

  return (
    <section className="ugc-studio-card ugc-detail-summary-accounts" aria-label="Connected accounts and tracking status">
      <div className="ugc-ci-performance-head">
        <div>
          <h2>Connected accounts &amp; tracking</h2>
          <p>Platform accounts grouped under this creator. Followers and subscribers stay separate by platform.</p>
        </div>
        <button type="button" className="ugc-ci-link" onClick={() => onChange({ section: 'accounts' })}>Manage accounts</button>
      </div>
      <div className="ugc-detail-summary-grid">
        {accounts.map((acc) => {
          const inf = infById.get(acc.id);
          const ops = opsById.get(acc.id);
          const syncState = acc.platform === 'youtube'
            ? 'YouTube automation restricted'
            : (TRACKING_LABELS[inf?.automaticSynchronization || ops?.schedule?.automatic || 'disabled'] || 'Off');
          return (
            <div key={acc.id} className="ugc-detail-summary-pill">
              <div className="ugc-detail-summary-top">
                <span className={`ugc-inf-acct-pill is-${acc.platform}`}>
                  <PlatformIcon platform={acc.platform} />
                  <strong>@{acc.handle || inf?.username || 'unknown'}</strong>
                </span>
                <span className={`ugc-inf-identity is-${acc.identityStatus === 'verified' ? 'verified' : 'pending'}`}>
                  <i aria-hidden="true" />
                  {acc.identityStatus === 'verified' ? 'Verified' : 'Pending'}
                </span>
              </div>
              <p>{syncState}{inf?.lastSuccessfulSynchronization ? ` · Last sync ${shortWhen(inf.lastSuccessfulSynchronization)}` : ''}</p>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function MetricStrip({ report }) {
  const overview = report.accountOverview;
  const provider = overview.providerReported;
  const collected = overview.collected;
  const youtube = overview.account.platform === 'youtube';
  const metrics = youtube
    ? [
      ['Subscribers', metricText(provider.subscribers), 'Provider-reported'],
      ['Channel views', metricText(provider.totalViews), 'Provider-reported'],
      ['Reported videos', metricText(provider.contentCount), 'Lifetime total'],
      ['Collected content', formatNumber(collected.tracked), 'Collected sample'],
    ]
    : [
      ['Followers', metricText(provider.followers), 'Provider-reported'],
      ['Following', metricText(provider.following), 'Provider-reported'],
      ['Reported posts', metricText(provider.contentCount), 'Lifetime total'],
      ['Collected content', formatNumber(collected.tracked), `${formatNumber(collected.owned)} owned · ${formatNumber(collected.collaboratorAssociated)} collaborator-associated`],
    ];
  return (
    <section className="ugc-studio-card ugc-ci-strip" aria-label="Account statistics">
      <ul className="ugc-ci-kpis">
        {metrics.map(([label, value, detail]) => (
          <li key={label}>
            <strong>{value}</strong>
            <span>{label}</span>
            <em>{detail}</em>
          </li>
        ))}
      </ul>
      <p>Audience totals are the latest stored account observation. Collected content follows the filters. These are not live counts.</p>
    </section>
  );
}

function Filters({ filters, onChange, onReset }) {
  const inverted = filters.publishedFrom && filters.publishedTo && filters.publishedFrom > filters.publishedTo;
  return (
    <div className="ugc-studio-filters">
      <div className="ugc-studio-toolbar">
        <label>
          <span>Platform</span>
          <select aria-label="Platform" value={filters.platform} onChange={(event) => onChange({ platform: event.target.value })}>
            <option value="">All platforms</option>
            <option value="instagram">Instagram</option>
            <option value="youtube">YouTube</option>
          </select>
        </label>
        <label>
          <span>Ownership</span>
          <select aria-label="Ownership" value={filters.ownership} onChange={(event) => onChange({ ownership: event.target.value })}>
            <option value="associated">All associated</option>
            <option value="owned">Owned</option>
            <option value="collaborator">Collaborator-associated</option>
          </select>
        </label>
        <div className="ugc-studio-range" role="group" aria-label="Published">
          <span>Published</span>
          <label>
            <span className="ugc-sr">Published from</span>
            <input aria-label="Published from" type="date" value={filters.publishedFrom.slice(0, 10)} onChange={(event) => onChange({ publishedFrom: event.target.value })} />
          </label>
          <span aria-hidden="true">–</span>
          <label>
            <span className="ugc-sr">Published to</span>
            <input aria-label="Published to" type="date" value={filters.publishedTo.slice(0, 10)} onChange={(event) => onChange({ publishedTo: event.target.value })} />
          </label>
        </div>
        <p className="ugc-studio-zone">Timezone · {filters.timezone || 'Asia/Kolkata'}</p>
        {filtersModified(filters) ? <button type="button" className="ugc-studio-btn" onClick={onReset}>Reset</button> : null}
      </div>
      {inverted ? <p className="ugc-studio-warn" role="alert">The start date is after the end date.</p> : null}
      <details className="ugc-studio-advanced">
        <summary>Advanced filters</summary>
        <div>
          <label>
            <span>Format</span>
            <select aria-label="Format" value={filters.format} onChange={(event) => onChange({ format: event.target.value })}>
              <option value="">All formats</option>
              {FORMATS.map((format) => <option key={format} value={format}>{formatLabel(format)}</option>)}
            </select>
          </label>
          <label>
            <span>Sort</span>
            <select aria-label="Sort" value={filters.sort} onChange={(event) => onChange({ sort: event.target.value })}>
              <option value="likes">Likes</option>
              <option value="comments">Comments</option>
              <option value="views">Views</option>
              <option value="publishedAt">Publication date</option>
            </select>
          </label>
          <label>
            <span>Observation cutoff</span>
            <input aria-label="Observation cutoff" type="date" value={filters.observedAt.slice(0, 10)} onChange={(event) => onChange({ observedAt: event.target.value })} />
          </label>
          <label>
            <span>Timezone</span>
            <input aria-label="Timezone" value={filters.timezone} onChange={(event) => onChange({ timezone: event.target.value })} />
          </label>
        </div>
      </details>
    </div>
  );
}

function EngagementCard({ report }) {
  const follower = report.engagement?.followerBased;
  const view = report.engagement?.viewBased;
  const views = report.dataQuality?.metrics?.views;
  const youtube = report.accountOverview.account.platform === 'youtube';
  const primary = youtube ? report.engagement?.subscriberBased : follower;
  const primaryLabel = youtube ? 'Subscriber-based mean' : 'Follower-based mean';
  const coverage = views ? `Views available for ${availableCount(views)} of ${coverageCount(views)} collected items.` : 'View coverage is not available for this sample.';
  return (
    <section className="ugc-studio-card ugc-ci-rates">
      <h2>Engagement intelligence</h2>
      <p>Mean of individual rates. Each item has equal weight.</p>
      <div>
        <article>
          <strong>{rateText(primary)}</strong>
          <span>{primaryLabel}</span>
        </article>
        <article>
          <strong>{rateText(view)}</strong>
          <span>View-based mean</span>
        </article>
      </div>
      <p>{coverage}</p>
    </section>
  );
}

function Observations({ report }) {
  const performance = report.performance || {};
  return (
    <section className="ugc-studio-card">
      <h2>Content observations</h2>
      <div className="ugc-studio-obs">
        <article>
          <span>Observed likes</span>
          <strong>{formatNumber(performance.likes?.sum)}</strong>
          <em>Average {formatNumber(performance.likes?.average)} per item</em>
        </article>
        <article>
          <span>Observed comments</span>
          <strong>{formatNumber(performance.comments?.sum)}</strong>
          <em>Average {formatNumber(performance.comments?.average)} per item</em>
        </article>
        <article>
          <span>Observed views</span>
          <strong>{formatNumber(performance.views?.sum)}</strong>
          <em>{performance.views?.contributingCount ? `From ${formatNumber(performance.views.contributingCount)} items with views` : 'Missing views are excluded'}</em>
        </article>
      </div>
      {report.engagement?.denominatorAlignment?.aligned === false ? (
        <p className="ugc-studio-note">The account observation time does not match the content observation time.</p>
      ) : null}
    </section>
  );
}

function SortSwitch({ sort, onChange }) {
  return (
    <div className="ugc-studio-switch" role="group" aria-label="Ranking metric">
      {['likes', 'comments', 'views'].map((metric) => (
        <button key={metric} type="button" className={sort === metric ? 'is-selected' : ''} aria-pressed={sort === metric} onClick={() => onChange({ sort: metric })}>
          {metric.charAt(0).toUpperCase() + metric.slice(1)}
        </button>
      ))}
    </div>
  );
}

function PostThumb({ item }) {
  const src = resolveThumbnail(item.thumbnail);
  const [broken, setBroken] = useState(false);
  if (!src || broken) {
    return (
      <span className="ugc-ci-thumb is-empty">
        <FormatIcon format={item.format} />
        <em>Preview unavailable</em>
      </span>
    );
  }
  return <img className="ugc-ci-thumb" src={src} alt="" onError={() => setBroken(true)} />;
}

function ContentRow({ item, timezone, selected, onSelect }) {
  const title = postTitle(item);
  const genre = genreWord(item);
  return (
    <button
      type="button"
      className={selected ? 'ugc-ci-row is-selected' : 'ugc-ci-row'}
      aria-pressed={selected}
      onClick={onSelect}
    >
      <PostThumb item={item} />
      <span className="ugc-ci-copy">
        <strong title={title.text}>{title.text}</strong>
        {title.source === 'classification' ? <em>Stored classification title</em> : null}
        <span>{[formatLabel(item.format), shortDate(item.publishedAt, timezone), classificationWord(item), genre].filter((part) => part && part !== 'Unknown format').join(' · ')}</span>
      </span>
      <span className="ugc-ci-metrics">
        <span><b>{metricText(item.likes)}</b><em>Likes</em></span>
        <span><b>{metricText(item.comments)}</b><em>Comments</em></span>
        <span><b>{metricText(item.views)}</b><em>Views</em></span>
      </span>
    </button>
  );
}

function Composition({ report, onChange }) {
  const items = report.formats?.items || [];
  const visible = items.filter((item) => item.count > 0);
  const total = visible.reduce((sum, item) => sum + item.count, 0);
  const stops = visible.reduce((segments, item, index) => {
    const start = segments.cursor;
    const next = start + (item.count / total) * 100;
    const color = index % 2 === 0 ? '#3459e6' : '#92a5e8';
    return { cursor: next, parts: [...segments.parts, `${color} ${start}% ${next}%`] };
  }, { cursor: 0, parts: [] }).parts;
  const observations = report.growth?.account?.followers?.observations ?? report.growth?.account?.subscribers?.observations ?? 0;
  const youtube = report.accountOverview.account.platform === 'youtube';
  const audience = youtube ? metricText(report.accountOverview.providerReported.subscribers) : metricText(report.accountOverview.providerReported.followers);
  const audienceLabel = youtube ? 'subscribers' : 'followers';
  return (
    <div className="ugc-studio-stack">
      <section className="ugc-studio-card">
        <h2>Content composition</h2>
        <p>{formatNumber(report.accountOverview.collected.tracked)} collected items. A format is not a genre.</p>
        <GenreCoverage genres={report.genres} className="ugc-ci-genre" />
        {total === 0 ? <p className="ugc-studio-empty">No collected content in this sample.</p> : (
          <>
            <div className="ugc-studio-segment" style={{ background: `linear-gradient(90deg, ${stops.join(', ')})` }} role="img" aria-label="Collected format distribution" />
            <ul className="ugc-studio-legend">
              {visible.map((item, index) => (
                <li key={item.format}><i style={{ background: index % 2 === 0 ? '#3459e6' : '#92a5e8' }} />{formatLabel(item.format)} · {formatNumber(item.count)} · {Number.isInteger(item.percentage) ? `${item.percentage}%` : formatPercent(item.percentage)}</li>
              ))}
            </ul>
          </>
        )}
      </section>
      <section className="ugc-studio-card">
        <h2>Audience history</h2>
        {observations < 2 ? (
          <>
            <p>Insufficient historical observations.</p>
            <p>Current audience: {audience} {audienceLabel}. Stored observations: {formatNumber(observations)}.</p>
            <p>Audience growth becomes available after multiple valid account snapshots have been collected.</p>
          </>
        ) : <p>Multiple observations are stored. Open Audience Growth for the historical series.</p>}
        <button type="button" className="ugc-ci-link" onClick={() => onChange?.({ section: 'growth' })}>Open audience growth</button>
      </section>
    </div>
  );
}

function HistoryChart({ points, timezone, label }) {
  const usable = (points || []).filter((point) => Number.isFinite(Number(point.value)));
  if (usable.length < 2) {
    return (
      <section className="ugc-studio-card">
        <h2>{label} history</h2>
        <p>Insufficient historical observations.</p>
        <p>{usable.length === 1 ? `Current ${label.toLowerCase()}: ${formatNumber(Number(usable[0].value))}.` : 'No stored audience observations.'}</p>
        <p>Stored observations: {formatNumber(usable.length)}. Audience growth becomes available after multiple valid account snapshots have been collected.</p>
      </section>
    );
  }
  const values = usable.map((point) => Number(point.value));
  const min = Math.min(...values);
  const max = Math.max(...values);
  const width = 640;
  const height = 180;
  const coords = values.map((value, index) => {
    const x = values.length === 1 ? width / 2 : (index / (values.length - 1)) * width;
    const y = max === min ? height / 2 : height - 16 - ((value - min) / (max - min)) * (height - 32);
    return `${x},${y}`;
  }).join(' ');
  return (
    <section className="ugc-studio-card">
      <h2>{label} history</h2>
      <p>Each point is a stored observation. Missing days are not filled in.</p>
      <svg className="ugc-studio-line" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`${label} history`}>
        <polyline points={coords} />
      </svg>
      <ul className="ugc-sr">
        {usable.map((point) => <li key={point.observedAt}>{label} {formatNumber(Number(point.value))} at {formatTimestamp(point.observedAt, timezone)}</li>)}
      </ul>
    </section>
  );
}

function Distribution({ title, rows, timezoneLabel }) {
  const max = rows.reduce((peak, row) => Math.max(peak, row.count || 0), 0);
  if (!rows.length) return <section className="ugc-studio-card"><h2>{title}</h2><p className="ugc-studio-empty">No observed publications in this sample.</p></section>;
  return (
    <section className="ugc-studio-card">
      <h2>{title}</h2>
      {timezoneLabel ? <p>{timezoneLabel}</p> : <p>Counts describe the collected sample only.</p>}
      <div className={rows.length > 12 ? 'ugc-studio-hours' : 'ugc-studio-week'}>
        {rows.map((row) => (
          <div key={row.label} title={`${row.label}: ${row.count}`}>
            <span><b style={{ height: `${max ? Math.max(row.count ? 8 : 0, (row.count / max) * 100) : 0}%` }} /></span>
            <em>{row.axis || ''}</em>
            <strong>{row.count}</strong>
          </div>
        ))}
      </div>
    </section>
  );
}

function FormatTable({ report }) {
  const items = report.formats?.items || [];
  const visible = items.filter((item) => item.count > 0);
  const total = visible.reduce((sum, item) => sum + item.count, 0);
  return (
    <section className="ugc-studio-card">
      <h2>Format performance</h2>
      <p>Averages use stored observations for that format. A missing average is not zero. Reel, image, carousel, and video describe format, not genre.</p>
      {total > 0 ? <div className="ugc-studio-segment" style={{ background: `linear-gradient(90deg, ${visible.reduce((segments, item, index) => {
        const start = segments.cursor;
        const next = start + (item.count / total) * 100;
        return { cursor: next, parts: [...segments.parts, `${index % 2 === 0 ? '#3459e6' : '#92a5e8'} ${start}% ${next}%`] };
      }, { cursor: 0, parts: [] }).parts.join(', ')})` }} /> : null}
      <div className="overflow-x-auto">
        <table className="ugc-studio-table">
          <caption className="ugc-sr">Content format performance</caption>
          <thead>
            <tr>{['Format', 'Content count', 'Share', 'Average likes', 'Average views'].map((heading) => <th key={heading} scope="col">{heading}</th>)}</tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.format}>
                <th scope="row"><FormatIcon format={item.format} /> {formatLabel(item.format)}</th>
                <td>{formatNumber(item.count)}</td>
                <td>{item.percentage == null ? 'Unavailable' : formatPercent(item.percentage)}</td>
                <td>{item.likes?.average == null ? 'Unavailable' : formatNumber(item.likes.average)}</td>
                <td>{item.views?.average == null ? 'Unavailable' : formatNumber(item.views.average)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Inspector({ item, timezone }) {
  if (!item) return <section className="ugc-studio-card"><h2>Selected content</h2><p>No collected content matches these filters.</p></section>;
  const title = postTitle(item);
  const genre = genreWord(item);
  const row = item.classification?.availability === 'present' ? item.classification : null;
  const caption = textValue(item.caption);
  const note = recordNote(item);
  return (
    <section className="ugc-studio-card ugc-ci-inspector" aria-label="Selected content">
      <h2>Selected content</h2>
      <div className="ugc-ci-preview"><PostThumb item={item} /></div>
      <h3 title={title.text}>{title.text}</h3>
      {title.source === 'classification' ? <p>Stored classification title, not the original provider title.</p> : null}
      <p>{[formatLabel(item.format), relationshipLabel(item.relationship)].filter((part) => part && part !== 'Unknown format').join(' · ')}</p>
      <dl>
        <div><dt>Published</dt><dd>{formatTimestamp(item.publishedAt, timezone)}</dd></div>
        <div><dt>Observed</dt><dd>{formatTimestamp(item.observedAt, timezone)}</dd></div>
        <div><dt>Likes</dt><dd>{metricText(item.likes)}</dd></div>
        <div><dt>Comments</dt><dd>{metricText(item.comments)}</dd></div>
        <div><dt>Views</dt><dd>{metricText(item.views)}</dd></div>
        <div><dt>Classification</dt><dd>{classificationWord(item)}{genre ? ` · ${genre}` : ''}</dd></div>
        {row?.secondaryGenres?.length ? <div><dt>Secondary genres</dt><dd>{row.secondaryGenres.map((id) => genreName(GENRE_TAXONOMY, id) || id).join(', ')}</dd></div> : null}
        {row?.detailedGenre ? <div><dt>Detailed genre</dt><dd>{row.detailedGenre}</dd></div> : null}
        {row?.contentIntent ? <div><dt>Content intent</dt><dd>{row.contentIntent}</dd></div> : null}
        {row?.reviewStatus ? <div><dt>Review</dt><dd>{stateLabel(row.reviewStatus)}</dd></div> : null}
      </dl>
      {note ? <p>{note}</p> : null}
      {caption ? <details><summary>Caption</summary><p>{caption}</p></details> : <p>No caption stored.</p>}
      <div className="ugc-detail-account-actions">
        <OriginalLinkActions variant="pills" permalink={item.permalink} platform={item.platform} format={item.format} />
        {item.contentId ? <Link className="ugc-studio-btn" to={`/ugc/admin/content/${item.contentId}`}>Content intelligence</Link> : null}
      </div>
    </section>
  );
}

function ContentWorkspace({ content, timezone, onChange }) {
  const page = content?.content;
  const items = page?.items || [];
  const [picked, setPicked] = useState('');
  const selectedId = items.some((item) => item.contentId === picked) ? picked : (items[0]?.contentId || '');
  const selected = items.find((item) => item.contentId === selectedId) || null;
  if (!page) return <p className="ugc-studio-empty">Loading collected content.</p>;
  const pageCount = Math.max(1, Math.ceil((page.total || 0) / (page.pageSize || 1)));
  const sampleNote = 'Ranked within the analyzed sample, at most 500 posts. This is not a lifetime ranking.';
  return (
    <div className="ugc-ci-performance">
      <div className="ugc-ci-performance-head">
        <div>
          <h2>Content performance</h2>
          <p>{formatNumber(page.total)} collected items in this sample. {sampleNote}</p>
        </div>
        <SortSwitch sort={page.sort || 'likes'} onChange={onChange} />
      </div>
      <p className="ugc-studio-note">Historical posts are queued for video genre classification. The genre screen shows Queued, Classifying, and Classified as each video is processed automatically. Nothing on this page starts a classification.</p>
      <div className="ugc-ci-workspace">
        <section className="ugc-studio-card ugc-ci-list" aria-label="Collected posts">
          {items.length ? items.map((item) => (
            <ContentRow
              key={item.contentId || item.platformContentId}
              item={item}
              timezone={timezone}
              selected={item.contentId === selectedId}
              onSelect={() => setPicked(item.contentId || '')}
            />
          )) : <p>No collected content matches these filters.</p>}
          {page.total > 0 ? (
            <div className="ugc-studio-pager">
              <button type="button" onClick={() => onChange({ page: String(Math.max(1, Number(page.page) - 1)) })}>Previous</button>
              <span>Page {page.page} of {pageCount}</span>
              <button type="button" onClick={() => onChange({ page: String(Number(page.page) + 1) })}>Next</button>
            </div>
          ) : null}
        </section>
        <Inspector item={selected} timezone={timezone} />
      </div>
    </div>
  );
}

function Coverage({ report }) {
  const quality = report.dataQuality || {};
  const follower = report.engagement?.followerBased?.aggregateRatio;
  const view = report.engagement?.viewBased?.aggregateRatio;
  return (
    <section className="ugc-studio-coverage">
      <p>{quality.partialCollection ? 'Showing collected content, not complete account history.' : 'Collected publications match the stored sample.'}</p>
      <details>
        <summary>Data coverage &amp; methodology</summary>
        <ul>
          <li>The mean gives every contributing item equal weight. The cumulative ratio divides one summed numerator by one denominator. A cumulative ratio above 100% is not a share of unique followers.</li>
          <li>Cumulative follower-based ratio: {follower?.status === 'present' ? formatPercent(follower.value) : 'Unavailable'}{follower?.numerator != null ? ` (${formatNumber(follower.numerator)} / ${formatNumber(follower.denominator)})` : ''}.</li>
          <li>Cumulative view-based ratio: {view?.status === 'present' ? formatPercent(view.value) : 'Unavailable'}{view?.numerator != null ? ` (${formatNumber(view.numerator)} / ${formatNumber(view.denominator)})` : ''}.</li>
          <li>Missing likes, comments, and views are excluded. They are not counted as zero.</li>
          <li>{quality.ownershipLimitation || 'A different owner id is evidence of an ownership difference. It is not proof of an official collaboration.'}</li>
          {report.formats?.shortsClassification?.availability === 'unsupported' ? <li>Classification is unavailable. Content format is not genre.</li> : null}
        </ul>
      </details>
    </section>
  );
}

function TopPreview({ report, timezone, onChange }) {
  const ranked = report.performance?.topPerforming;
  const items = (ranked?.items || []).slice(0, 5);
  const tracked = report.accountOverview?.collected?.tracked;
  const countLabel = Number.isInteger(tracked) ? `Explore all ${formatNumber(tracked)} posts` : 'Explore all collected content';
  return (
    <section className="ugc-studio-card">
      <div className="ugc-studio-card-head">
        <div>
          <h2>Top content</h2>
          <p>Highest in this analyzed sample{Number.isInteger(ranked?.rankedCount) ? `, ${formatNumber(ranked.rankedCount)} ranked` : ''}. Not a lifetime ranking.</p>
        </div>
        <SortSwitch sort={ranked?.sort || 'likes'} onChange={onChange} />
      </div>
      {items.length ? (
        <div className="ugc-ci-list">
          {items.map((item, index) => (
            <ContentRow key={item.contentId || item.platformContentId || index} item={item} timezone={timezone} selected={false} onSelect={() => onChange({ section: 'content' })} />
          ))}
        </div>
      ) : <p>No collected posts match these filters.</p>}
      <button type="button" className="ugc-ci-link" onClick={() => onChange({ section: 'content' })}>{countLabel}</button>
    </section>
  );
}

function Overview({ report, creatorRecord, influencerRows, operationsAccounts, timezone, onChange }) {
  return (
    <div className="ugc-studio-overview ugc-ci-overview">
      <ConnectedSummaryCard
        creatorRecord={creatorRecord}
        influencerRows={influencerRows}
        operationsAccounts={operationsAccounts}
        onChange={onChange}
      />
      <MetricStrip report={report} />
      <div className="ugc-studio-row-1">
        <EngagementCard report={report} />
        <Observations report={report} />
      </div>
      <div className="ugc-ci-insights">
        <TopPreview report={report} timezone={timezone} onChange={onChange} />
        <Composition report={report} onChange={onChange} />
      </div>
      <Coverage report={report} />
    </div>
  );
}

function Posting({ report, timezone }) {
  const posting = report.posting || {};
  const weekSource = posting.weekdayDistribution || [];
  const weekdays = weekSource.length ? WEEKDAYS.map((name) => weekSource.find((row) => row.weekday === name) || { weekday: name, count: 0 }) : [];
  const hourSource = posting.hourDistribution || [];
  const hours = hourSource.length ? Array.from({ length: 24 }, (_, hour) => hourSource.find((row) => row.hour === hour) || { hour, count: 0 }) : [];
  return (
    <div className="ugc-studio-stack">
      <p className="ugc-studio-note">
        {posting.label === 'observed_sample' ? 'Collected sample, not complete posting history.' : 'The collected publications match the provider-reported count.'}
        {' '}Latest publication: {formatTimestamp(posting.latestPublishedAt, timezone)}. Times use {posting.timezone || timezone}.
      </p>
      <div className="ugc-studio-row-1">
        <Distribution title="Publication weekday" rows={weekdays.map((row) => ({ label: row.weekday, axis: row.weekday, count: row.count }))} />
        <Distribution title="Publication hour" timezoneLabel={`Hour of publication in ${posting.timezone || timezone}. Equal counts use equal heights.`} rows={hours.map((row) => ({ label: `${row.hour}:00`, axis: row.hour % 6 === 0 ? String(row.hour).padStart(2, '0') : '', count: row.count }))} />
      </div>
      <Coverage report={report} />
    </div>
  );
}

export default function CreatorStudio({
  loading,
  error,
  creatorName,
  creatorRecord = null,
  accounts,
  selected,
  influencerRows = [],
  operationsAccounts = [],
  syncHistory = [],
  genreQueue = [],
  filters,
  search,
  content,
  contentError,
  onChange,
  onReset,
  onRefresh,
}) {
  const [linkingAccount, setLinkingAccount] = useState(false);
  const requested = filters.section || 'overview';
  const managementSections = new Set(['accounts', 'collection', 'settings']);
  const canRenderWithoutAnalytics = Boolean(creatorRecord && (managementSections.has(requested) || !selected));
  const section = (!selected && creatorRecord && !managementSections.has(requested)) ? 'accounts' : requested;
  const effectiveName = creatorName || creatorRecord?.displayName || 'Influencer';

  return (
    <div className="ugc-studio">
      {loading && !creatorRecord ? <div className="ugc-studio-skel" role="status" aria-label="Loading creator analytics" /> : null}
      {!loading && error && !creatorRecord ? (
        <section className="ugc-studio-card" role="alert">
          <h1>Unable to load creator analytics</h1>
          <p>{error}</p>
        </section>
      ) : null}
      {!loading && !error && !selected && !creatorRecord ? (
        <section className="ugc-studio-card" role="alert"><h1>This creator has no active platform account.</h1></section>
      ) : null}
      {(selected || canRenderWithoutAnalytics) ? (
        <>
          <Profile
            creatorName={effectiveName}
            creatorRecord={creatorRecord}
            selected={selected}
            accounts={accounts}
            search={search}
            onChange={onChange}
            onLinkAccount={() => setLinkingAccount(true)}
          />
          <nav className="ugc-studio-tabs" aria-label="Creator analytics sections">
            {SECTIONS.map(([id, label]) => (
              <button key={id} type="button" className={section === id ? 'is-active' : ''} aria-current={section === id ? 'page' : undefined} onClick={() => onChange({ section: id })}>
                {label}
              </button>
            ))}
          </nav>

          {ANALYTICS_SECTIONS.has(section) && selected ? <Filters filters={filters} onChange={onChange} onReset={onReset} /> : null}

          {section === 'accounts' ? (
            <ConnectedAccountsSection
              creator={creatorRecord}
              influencerRows={influencerRows}
              operationsAccounts={operationsAccounts}
              onLinkAccount={() => setLinkingAccount(true)}
              onRefresh={onRefresh}
            />
          ) : null}

          {section === 'collection' ? (
            <CollectionSyncSection
              creator={creatorRecord || { id: selected?.accountOverview?.account?.creatorId, displayName: effectiveName, accounts: selected ? [{ id: selected.accountOverview.account.id, platform: selected.accountOverview.account.platform, handle: textValue(selected.accountOverview.profile?.handle), identityStatus: selected.accountOverview.account.identityStatus, status: 'active' }] : [] }}
              selectedAccountId={selected?.accountOverview?.account?.id}
              influencerRows={influencerRows}
              operationsAccounts={operationsAccounts}
              syncHistory={syncHistory}
              onRefresh={onRefresh}
            />
          ) : null}

          {section === 'genres' ? (
            <GenreIntelligenceSection
              creatorId={creatorRecord?.id}
              selected={selected}
              content={content}
              queueItems={genreQueue}
              timezone={filters.timezone}
              onReviewSaved={onRefresh}
            />
          ) : null}

          {section === 'settings' ? (
            <CreatorSettingsSection
              key={creatorRecord?.id || 'settings'}
              creator={creatorRecord}
              onRefresh={onRefresh}
            />
          ) : null}

          {section === 'overview' && selected ? (
            <Overview
              report={selected}
              creatorRecord={creatorRecord}
              influencerRows={influencerRows}
              operationsAccounts={operationsAccounts}
              timezone={filters.timezone}
              onChange={onChange}
            />
          ) : null}
          {section === 'content' && selected ? (
            contentError ? <p className="ugc-studio-warn" role="alert">{contentError}</p> : (
              <ContentWorkspace content={content} timezone={filters.timezone} onChange={onChange} />
            )
          ) : null}
          {section === 'growth' && selected ? (
            <HistoryChart
              points={selected.accountOverview.account.platform === 'youtube' ? selected.growth?.account?.subscribers?.series : selected.growth?.account?.followers?.series}
              timezone={filters.timezone}
              label={selected.accountOverview.account.platform === 'youtube' ? 'Subscribers' : 'Followers'}
            />
          ) : null}
          {section === 'engagement' && selected ? (
            <div className="ugc-studio-stack">
              <EngagementCard report={selected} />
              <section className="ugc-studio-card">
                <h2>Cumulative ratios</h2>
                <p>These divide one summed numerator by one denominator. They are not the mean rates above.</p>
                <Coverage report={selected} />
              </section>
            </div>
          ) : null}
          {section === 'posting' && selected ? <Posting report={selected} timezone={filters.timezone} /> : null}
          {section === 'formats' && selected ? (
            <div className="ugc-studio-stack">
              <FormatTable report={selected} />
              <Coverage report={selected} />
            </div>
          ) : null}

          {linkingAccount && creatorRecord ? (
            <InfluencerOnboarding
              initialCreator={creatorRecord}
              onClose={(committed) => {
                setLinkingAccount(false);
                if (committed) onRefresh?.();
              }}
            />
          ) : null}
        </>
      ) : null}
    </div>
  );
}
