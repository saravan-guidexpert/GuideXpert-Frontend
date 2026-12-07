import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  LuArrowUpRight,
  LuBadgeCheck,
  LuClapperboard,
  LuGalleryHorizontal,
  LuImage,
  LuInstagram,
  LuVideo,
  LuYoutube,
} from 'react-icons/lu';
import { availableCount, coverageCount, formatCompactNumber, formatNumber, formatPercent, formatTimestamp, metricText, textValue } from './format';
import GenreCoverage from './GenreCoverage';
import PerformancePanel from './PerformancePanel';
import OriginalLinkActions, { OriginalThumb } from '../OriginalLink.jsx';
import { resolveThumbnail } from '../originalLink.js';

const FORMATS = ['image', 'carousel', 'video', 'reel'];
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

function initials(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'AC';
  return parts.slice(0, 2).map((part) => part[0]).join('').toUpperCase();
}

function safeUrl(value) {
  if (!value || typeof value !== 'string') return '';
  try {
    const url = new URL(value);
    if (url.protocol === 'https:' || url.protocol === 'http:') return url.href;
  } catch {
    return '';
  }
  return '';
}

function formatLabel(value) {
  if (!value) return '';
  if (value === 'carousel') return 'Carousel';
  if (value === 'reel') return 'Reel';
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function shortDate(value, timezone) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', timeZone: timezone }).format(date);
}

function stampParts(value, timezone) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return {
    day: new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: timezone }).format(date),
    time: new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: timezone }).format(date),
    full: formatTimestamp(value, timezone),
  };
}

function readableTitle(value) {
  const text = String(value || '').replace(/#[^\s#]+/g, ' ').replace(/\s+/g, ' ').trim();
  const words = text.replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  if (words.length < 2) return '';
  return text.length > 80 ? `${text.slice(0, 77).trim()}…` : text;
}

function contentLabel(item, timezone) {
  const stored = textValue(item.title) || textValue(item.caption);
  const full = readableTitle(stored);
  if (full) return { label: full, source: stored };
  const format = item.format ? formatLabel(item.format) : '';
  const date = shortDate(item.publishedAt, timezone);
  if (format && date) return { label: `${format} · ${date}`, source: '' };
  if (format) return { label: format, source: '' };
  return { label: 'Untitled content', source: '' };
}

function presentNumber(metric) {
  if (!metric || (metric.availability !== 'present' && metric.availability !== 'zero')) return null;
  return typeof metric.value === 'number' ? metric.value : null;
}

function rateText(engagement) {
  const mean = engagement?.meanOfIndividualRates;
  if (mean?.status === 'present' && typeof mean.value === 'number') return formatPercent(mean.value);
  return '—';
}

function audienceFigure(metric) {
  const text = metricText(metric);
  if (text === 'Unavailable' || text === 'Hidden' || text === 'Unsupported') return { text: '—', title: text };
  if (typeof metric?.value === 'number' && Math.abs(metric.value) >= 10000) {
    return { text: formatCompactNumber(metric.value), title: formatNumber(metric.value) };
  }
  return { text, title: text };
}

function relationshipLabel(value) {
  if (value === 'owned') return 'Owned';
  if (value === 'collaborator') return 'Collaborator-associated';
  if (value === 'appeared') return 'Appeared';
  return value || 'Unavailable';
}

function durationText(metric) {
  const text = metricText(metric);
  if (text === 'Unavailable' || text === 'Hidden' || text === 'Unsupported') return null;
  return `${text} sec`;
}

function PlatformIcon({ platform }) {
  if (platform === 'youtube') return <LuYoutube size={14} aria-hidden="true" />;
  return <LuInstagram size={14} aria-hidden="true" />;
}

function FormatIcon({ format }) {
  if (format === 'carousel') return <LuGalleryHorizontal size={16} aria-hidden="true" />;
  if (format === 'reel') return <LuClapperboard size={16} aria-hidden="true" />;
  if (format === 'video') return <LuVideo size={16} aria-hidden="true" />;
  return <LuImage size={16} aria-hidden="true" />;
}

function Dash({ reason = 'Unavailable' }) {
  return <span className="ugc-acct-dash" title={reason} aria-label={reason}>—</span>;
}

function MetricCell({ metric }) {
  const text = metricText(metric);
  if (text === 'Unavailable' || text === 'Hidden' || text === 'Unsupported') return <Dash reason={text} />;
  return text;
}

function filtersModified(filters) {
  return Object.entries(DEFAULTS).some(([name, value]) => filters[name] !== value);
}

export default function AccountStudio({
  loading,
  error,
  report,
  content,
  contentError,
  contentLoading,
  filters,
  search,
  onChange,
  onReset,
  performance,
  performanceError,
  performanceLoading,
}) {
  if (loading) {
    return (
      <div className="ugc-acct">
        <div className="ugc-acct-skel" role="status" aria-label="Loading account analytics" />
      </div>
    );
  }
  if (error || !report) {
    return (
      <div className="ugc-acct">
        <div role="alert" className="ugc-acct-error">{error || 'The account analytics could not be loaded.'}</div>
      </div>
    );
  }
  const overview = report.accountOverview;
  return (
    <div className="ugc-acct">
      {overview.creator?.id ? (
        <div className="ugc-acct-nav-bar">
          <Link className="ugc-acct-back" to={`/ugc/admin/creators/${overview.creator.id}${search ? `?${search}` : ''}`}>Back to creator</Link>
          <div className="ugc-acct-nav-links">
            <Link className="ugc-acct-back" to={`/ugc/admin/creators/${overview.creator.id}?section=accounts`}>Manage accounts</Link>
            <Link className="ugc-acct-back" to={`/ugc/admin/creators/${overview.creator.id}?section=collection&account=${overview.account.id}`}>Collection &amp; Sync</Link>
          </div>
        </div>
      ) : null}
      <Profile report={report} filters={filters} />
      <PerformancePanel data={performance} error={performanceError} loading={performanceLoading} title="Influencer performance" />
      <Filters filters={filters} onChange={onChange} onReset={onReset} />
      <div className="ugc-acct-grid">
        <Engagement report={report} />
        <Observations report={report} />
        <Ranked report={report} timezone={filters.timezone} />
        <div className="ugc-acct-span-4 ugc-acct-side">
          <Composition report={report} />
          <Associations report={report} />
        </div>
        <Performance
          content={content}
          contentError={contentError}
          contentLoading={contentLoading}
          filters={filters}
          search={search}
          timezone={filters.timezone}
          onChange={onChange}
        />
      </div>
      <Methodology report={report} timezone={filters.timezone} />
    </div>
  );
}

function Profile({ report, filters }) {
  const overview = report.accountOverview;
  const profile = overview.profile;
  const account = overview.account;
  const name = textValue(profile.displayName) || 'Account name unavailable';
  const handle = textValue(profile.handle);
  const picture = safeUrl(textValue(profile.avatarUrl) || account.avatarUrl || '');
  const profileUrl = safeUrl(account.profileUrl);
  const youtube = account.platform === 'youtube';
  const provider = overview.providerReported;
  const collected = overview.collected;
  const verified = account.identityStatus === 'verified';
  const latest = stampParts(overview.observation?.latestObservedAt, filters.timezone);
  const snapshot = stampParts(overview.observation?.accountObservedAt, filters.timezone);
  const observations = youtube ? report.growth?.account?.subscribers?.observations : report.growth?.account?.followers?.observations;
  const metrics = youtube
    ? [
      ['Subscribers', audienceFigure(provider.subscribers), 'Provider-reported'],
      ['Channel views', audienceFigure(provider.totalViews), 'Provider-reported'],
      ['Reported videos', audienceFigure(provider.contentCount), 'Lifetime total'],
      ['Collected content', { text: formatNumber(collected.tracked), title: formatNumber(collected.tracked) }, 'Follows the filters'],
    ]
    : [
      ['Followers', audienceFigure(provider.followers), 'Provider-reported'],
      ['Following', audienceFigure(provider.following), 'Provider-reported'],
      ['Provider-reported posts', audienceFigure(provider.contentCount), 'Lifetime total'],
      ['Collected content', { text: formatNumber(collected.tracked), title: formatNumber(collected.tracked) }, `${formatNumber(collected.owned)} owned · ${formatNumber(collected.collaboratorAssociated)} collaborator-associated`],
    ];
  return (
    <section className="ugc-acct-profile">
      <div className="ugc-acct-id">
        {picture ? <img className="ugc-acct-avatar" src={picture} alt="" /> : <span className="ugc-acct-avatar" aria-hidden="true">{initials(name)}</span>}
        <div className="ugc-acct-who">
          <h1>{name}</h1>
          <p className={`ugc-acct-handle is-${youtube ? 'yt' : 'ig'}`}>
            <PlatformIcon platform={account.platform} />
            <span>{handle ? `@${handle.replace(/^@/, '')}` : 'Username unavailable'}</span>
            {account.identityStatus ? (
              <span className="ugc-acct-verify" title="Identity verification stored in GuideXpert. This is not a platform verification badge.">
                {verified ? <LuBadgeCheck size={14} aria-hidden="true" /> : <i className="ugc-acct-dot" aria-hidden="true" />}
                <span>{verified ? 'Verified in GuideXpert' : account.identityStatus === 'pending_verification' ? 'Pending verification' : 'Verification unavailable'}</span>
              </span>
            ) : null}
            {profileUrl ? <a className="ugc-acct-ext" href={profileUrl} target="_blank" rel="noreferrer">View profile <LuArrowUpRight size={13} aria-hidden="true" /></a> : null}
          </p>
        </div>
        <div className="ugc-acct-observe">
          <p>
            <span>Latest observation</span>
            <strong title={latest?.full || 'No observation'}>{latest ? `${latest.day}, ${latest.time}` : 'No observation'}</strong>
          </p>
          <p>
            <span>Account snapshot</span>
            <strong title={snapshot?.full || 'No observation'}>{snapshot ? `${snapshot.day}, ${snapshot.time}` : 'No observation'}</strong>
          </p>
        </div>
      </div>
      <div className="ugc-acct-metrics" aria-label="Audience">
        {metrics.map(([label, figure, detail]) => (
          <article key={label}>
            <span>{label}</span>
            <strong title={figure.title}>{figure.text}</strong>
            <em>{detail}</em>
          </article>
        ))}
      </div>
      <p className="ugc-acct-footnote">
        Audience totals are the latest observation. Collected content follows the filters, not the full account history.
        {observations < 2 ? ' Historical growth needs another snapshot.' : ''}
      </p>
    </section>
  );
}

function Filters({ filters, onChange, onReset }) {
  const inverted = filters.publishedFrom && filters.publishedTo && filters.publishedFrom > filters.publishedTo;
  const chips = [];
  if (filters.platform) chips.push({ id: 'platform', label: filters.platform === 'youtube' ? 'YouTube' : 'Instagram', clear: { platform: '' } });
  if (filters.ownership && filters.ownership !== 'associated') chips.push({ id: 'ownership', label: relationshipLabel(filters.ownership), clear: { ownership: 'associated' } });
  if (filters.publishedFrom || filters.publishedTo) chips.push({ id: 'published', label: `${filters.publishedFrom || 'Start'} – ${filters.publishedTo || 'Now'}`, clear: { publishedFrom: '', publishedTo: '' } });
  if (filters.format) chips.push({ id: 'format', label: formatLabel(filters.format), clear: { format: '' } });
  if (filters.observedAt) chips.push({ id: 'cutoff', label: `Cutoff ${filters.observedAt}`, clear: { observedAt: '' } });
  if (filters.timezone && filters.timezone !== 'Asia/Kolkata') chips.push({ id: 'timezone', label: filters.timezone, clear: { timezone: 'Asia/Kolkata' } });
  if (filters.sort && filters.sort !== 'likes') chips.push({ id: 'sort', label: `Sort ${filters.sort}`, clear: { sort: 'likes' } });
  return (
    <div className="ugc-acct-filters">
      <div className="ugc-acct-toolbar">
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
        <div className="ugc-acct-range" role="group" aria-label="Published">
          <span>Published</span>
          <label>
            <span className="ugc-sr">Published from</span>
            <input aria-label="Published from" type="date" value={(filters.publishedFrom || '').slice(0, 10)} onChange={(event) => onChange({ publishedFrom: event.target.value })} />
          </label>
          <span aria-hidden="true">–</span>
          <label>
            <span className="ugc-sr">Published to</span>
            <input aria-label="Published to" type="date" value={(filters.publishedTo || '').slice(0, 10)} onChange={(event) => onChange({ publishedTo: event.target.value })} />
          </label>
        </div>
        <p className="ugc-acct-zone">Timezone · {filters.timezone || 'Asia/Kolkata'}</p>
        {filtersModified(filters) ? <button type="button" className="ugc-acct-btn" onClick={onReset}>Reset</button> : null}
      </div>
      {inverted ? <p className="ugc-acct-warn" role="alert">The publication end date is earlier than the start date.</p> : null}
      {chips.length ? (
        <ul className="ugc-acct-chips">
          {chips.map((chip) => (
            <li key={chip.id}>
              <button type="button" onClick={() => onChange(chip.clear)}>{chip.label} <span aria-hidden="true">×</span><span className="ugc-sr">Remove filter</span></button>
            </li>
          ))}
        </ul>
      ) : null}
      <details className="ugc-acct-advanced">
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
            <span>Observation cutoff</span>
            <input aria-label="Observation cutoff" type="date" value={(filters.observedAt || '').slice(0, 10)} onChange={(event) => onChange({ observedAt: event.target.value })} />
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

function Engagement({ report }) {
  const platform = report.accountOverview.account.platform;
  const primary = platform === 'youtube' ? report.engagement?.subscriberBased : report.engagement?.followerBased;
  const views = report.dataQuality?.metrics?.views;
  const primaryLabel = platform === 'youtube' ? 'Subscriber-based mean' : 'Follower-based mean';
  return (
    <section className="ugc-acct-engage ugc-acct-span-5">
      <h2>Engagement intelligence</h2>
      <p>Mean of individual rates. Each item has equal weight.</p>
      <div>
        <article>
          <strong>{rateText(primary)}</strong>
          <span>{primaryLabel}</span>
        </article>
        <article>
          <strong>{rateText(report.engagement?.viewBased)}</strong>
          <span>View-based mean</span>
        </article>
      </div>
      {views ? <p>Views available for {availableCount(views)} of {coverageCount(views)} collected items.</p> : null}
      <details>
        <summary>How these rates are calculated</summary>
        <Ratio label="Cumulative follower-based ratio" ratio={report.engagement?.followerBased?.aggregateRatio} />
        <Ratio label="Cumulative view-based ratio" ratio={report.engagement?.viewBased?.aggregateRatio} />
        {platform === 'youtube' ? <Ratio label="Cumulative subscriber-based ratio" ratio={report.engagement?.subscriberBased?.aggregateRatio} /> : null}
        <p>A cumulative ratio above 100% divides summed interactions by one audience total. It is not a share of unique followers.</p>
      </details>
    </section>
  );
}

function Ratio({ label, ratio }) {
  if (!ratio) return null;
  const value = ratio.status === 'present' ? formatPercent(ratio.value) : 'Unavailable';
  const math = ratio.numerator != null ? ` (${formatNumber(ratio.numerator)} / ${formatNumber(ratio.denominator)})` : '';
  return <p>{label}: {value}{math}.</p>;
}

function Observations({ report }) {
  const performance = report.performance || {};
  const views = performance.views?.contributingCount;
  return (
    <section className="ugc-acct-card ugc-acct-span-7">
      <h2>Content observations</h2>
      <p>Sums use stored observations. A missing value is excluded.</p>
      <div className="ugc-acct-obs">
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
          <em>{views ? `From ${formatNumber(views)} ${views === 1 ? 'item' : 'items'} with views` : 'Missing views are excluded'}</em>
        </article>
      </div>
      {report.engagement?.denominatorAlignment?.aligned === false ? (
        <p className="ugc-acct-note">The account observation time does not match the content observation time.</p>
      ) : null}
    </section>
  );
}

function Ranked({ report, timezone }) {
  const sort = report.performance?.topPerforming?.sort || 'likes';
  const metricName = sort === 'comments' ? 'comments' : sort === 'views' ? 'views' : sort === 'publishedAt' ? 'publication date' : 'likes';
  const items = report.performance?.topPerforming?.items || [];
  const ranked = items.map((item) => ({
    item,
    value: sort === 'publishedAt' ? null : presentNumber(sort === 'comments' ? item.comments : sort === 'views' ? item.views : item.likes),
  })).filter((entry) => sort === 'publishedAt' || entry.value != null);
  const max = ranked.reduce((peak, entry) => Math.max(peak, entry.value || 0), 0);
  return (
    <section className="ugc-acct-card ugc-acct-span-8">
      <h2>Top-performing content</h2>
      <p>Ranked within the analyzed content sample by {metricName}.</p>
      {ranked.length === 0 ? <p className="ugc-acct-empty">No usable {metricName} counts in this sample.</p> : (
        <ol className="ugc-acct-rank">
          {ranked.map(({ item, value }, index) => {
            const presentation = contentLabel(item, timezone);
            const meta = [formatLabel(item.format), shortDate(item.publishedAt, timezone), relationshipLabel(item.relationship)].filter((part) => part && part !== 'Unavailable').join(' · ');
            const Row = item.contentId ? Link : 'div';
            const rowProps = item.contentId
              ? { to: `/ugc/admin/content/${item.contentId}`, title: item.platformContentId || undefined }
              : { title: item.platformContentId || undefined };
            return (
              <li key={item.contentId || item.platformContentId || index}>
                <Row {...rowProps}>
                  <i>{String(index + 1).padStart(2, '0')}</i>
                  <span className="ugc-acct-mark" aria-hidden="true"><FormatIcon format={item.format} /></span>
                  <span>
                    <strong>{presentation.label}</strong>
                    <em>{meta}</em>
                    {item.platformContentId ? <span className="ugc-sr">Provider content id {item.platformContentId}</span> : null}
                  </span>
                  <span className="ugc-acct-track" aria-hidden="true">{sort === 'publishedAt' ? null : <b className={index === 0 ? 'is-lead' : ''} style={{ width: `${max ? (value / max) * 100 : 0}%` }} />}</span>
                  <span className="ugc-acct-figure">
                    <b>{sort === 'publishedAt' ? shortDate(item.publishedAt, timezone) : formatNumber(value)}</b>
                    <em>{sort === 'publishedAt' ? '' : metricName}</em>
                  </span>
                </Row>
                <p className="ugc-orig-rank">
                  <OriginalLinkActions variant="text" permalink={item.permalink} platform={item.platform} format={item.format} />
                </p>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

function Composition({ report }) {
  const items = report.formats?.items || [];
  const visible = items.filter((item) => item.count > 0);
  const total = visible.reduce((sum, item) => sum + item.count, 0);
  const stops = visible.reduce((segments, item, index) => {
    const start = segments.cursor;
    const next = start + (item.count / total) * 100;
    const color = index % 2 === 0 ? '#3459e6' : '#92a5e8';
    return { cursor: next, parts: [...segments.parts, `${color} ${start}% ${next}%`] };
  }, { cursor: 0, parts: [] }).parts;
  return (
    <section className="ugc-acct-card">
      <h2>Content composition</h2>
      <p>{formatNumber(report.accountOverview.collected.tracked)} collected items. A format is not a genre.</p>
      <GenreCoverage genres={report.genres} className="ugc-acct-card" />
      {total === 0 ? <p className="ugc-acct-empty">No collected content in this sample.</p> : (
        <>
          <div className="ugc-acct-segment" style={{ background: `linear-gradient(90deg, ${stops.join(', ')})` }} role="img" aria-label="Collected format distribution" />
          <ul className="ugc-acct-legend">
            {visible.map((item, index) => (
              <li key={item.format}>
                <i style={{ background: index % 2 === 0 ? '#3459e6' : '#92a5e8' }} />
                <span>{formatLabel(item.format)}</span>
                <b>{formatNumber(item.count)} · {Number.isInteger(item.percentage) ? `${item.percentage}%` : formatPercent(item.percentage)}</b>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

function Associations({ report }) {
  const collected = report.accountOverview.collected;
  return (
    <section className="ugc-acct-card">
      <h2>Content associations</h2>
      <div className="ugc-acct-assoc">
        <article>
          <strong>{formatNumber(collected.owned)}</strong>
          <span>Owned</span>
        </article>
        <article>
          <strong>{formatNumber(collected.collaboratorAssociated)}</strong>
          <span>Collaborator-associated</span>
        </article>
      </div>
      <p>{report.dataQuality?.ownershipLimitation || 'A different owner id is evidence of an ownership difference. It is not proof of an official collaboration.'}</p>
    </section>
  );
}

function Performance({ content, contentError, contentLoading, filters, search, timezone, onChange }) {
  const page = content?.content;
  const total = page?.total;
  return (
    <section className="ugc-acct-card ugc-acct-span-12">
      <div className="ugc-acct-card-head">
        <div>
          <h2>Content performance</h2>
          <p>Explore individual collected content and its observed performance.</p>
        </div>
        <div className="ugc-acct-tools">
          <p>{contentLoading ? 'Loading results' : `${formatNumber(total || 0)} results`}</p>
          <label>
            <span className="ugc-sr">Sort</span>
            <select aria-label="Sort" value={filters.sort} onChange={(event) => onChange({ sort: event.target.value })}>
              <option value="likes">Likes</option>
              <option value="comments">Comments</option>
              <option value="views">Views</option>
              <option value="publishedAt">Publication date</option>
            </select>
          </label>
        </div>
      </div>
      {contentError ? <p className="ugc-acct-warn" role="alert">{contentError}</p> : null}
      {contentLoading ? <p className="ugc-acct-empty">Loading collected content.</p> : null}
      {!contentLoading && !contentError && (!page || !page.items?.length) ? <p className="ugc-acct-empty">No collected content matches these filters.</p> : null}
      {!contentLoading && page?.items?.length ? (
        <>
          <div className="overflow-x-auto">
            <table className="ugc-acct-table">
              <caption className="ugc-sr">Collected content performance</caption>
              <thead>
                <tr>
                  <th scope="col">Content</th>
                  <th scope="col">Published</th>
                  <th className="is-num" scope="col">Likes</th>
                  <th className="is-num" scope="col">Comments</th>
                  <th className="is-num" scope="col">Views</th>
                  <th className="is-num" scope="col">Plays</th>
                  <th scope="col">Ownership</th>
                  <th scope="col">Observed</th>
                  <th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {page.items.map((item) => <ContentRow key={item.contentId} item={item} timezone={timezone} search={search} />)}
              </tbody>
            </table>
          </div>
          <Pager page={page} onChange={onChange} />
        </>
      ) : null}
    </section>
  );
}

function ContentRow({ item, timezone, search }) {
  const [open, setOpen] = useState(false);
  const presentation = contentLabel(item, timezone);
  const caption = textValue(item.caption);
  const published = stampParts(item.publishedAt, timezone);
  const observed = stampParts(item.observedAt, timezone);
  const duration = durationText(item.durationSeconds);
  const cover = resolveThumbnail(item.thumbnail);
  const long = caption.length > 80;
  return (
    <tr>
      <th scope="row">
        <div className="ugc-acct-media">
          {cover
            ? <OriginalThumb thumbnail={item.thumbnail} platform={item.platform} format={item.format} size="sm" />
            : <span className="ugc-acct-thumb" aria-hidden="true"><FormatIcon format={item.format} /></span>}
          <div>
            <Link to={`/ugc/admin/content/${item.contentId}${search ? `?${search}` : ''}`}>{presentation.label}</Link>
            <p>
              <FormatIcon format={item.format} />
              <span>{formatLabel(item.format) || 'Format unavailable'}</span>
              {duration ? <span>{duration}</span> : null}
              {item.platform ? <span>{item.platform}</span> : null}
            </p>
            {caption ? (
              <p className={open ? 'ugc-acct-caption is-open' : 'ugc-acct-caption'}>
                {open || !long ? caption : `${caption.slice(0, 80)}…`}
              </p>
            ) : null}
            {item.platformContentId ? <span className="ugc-sr">Provider content id {item.platformContentId}</span> : null}
          </div>
        </div>
      </th>
      <td>{published ? <span className="ugc-acct-when" title={published.full}><b>{published.day}</b><em>{published.time}</em></span> : <Dash reason="No observation" />}</td>
      <td className="is-num"><MetricCell metric={item.likes} /></td>
      <td className="is-num"><MetricCell metric={item.comments} /></td>
      <td className="is-num"><MetricCell metric={item.views} /></td>
      <td className="is-num"><MetricCell metric={item.plays} /></td>
      <td>{relationshipLabel(item.relationship)}</td>
      <td>{observed ? <span className="ugc-acct-when" title={observed.full}><b>{observed.day}</b><em>{observed.time}</em></span> : <Dash reason="No observation" />}</td>
      <td>
        <details className="ugc-acct-menu">
          <summary>Actions</summary>
          <div>
            <Link to={`/ugc/admin/content/${item.contentId}${search ? `?${search}` : ''}`}>Open content</Link>
            {caption ? <button type="button" onClick={() => setOpen((value) => !value)}>{open ? 'Hide caption' : 'Show caption'}</button> : null}
            <OriginalLinkActions variant="menu" permalink={item.permalink} platform={item.platform} format={item.format} />
          </div>
        </details>
      </td>
    </tr>
  );
}

function Pager({ page, onChange }) {
  const pageCount = Math.max(1, Math.ceil((page.total || 0) / (page.pageSize || 1)));
  if (!page.total) return null;
  return (
    <div className="ugc-acct-pager">
      <button type="button" onClick={() => onChange({ page: String(Math.max(1, Number(page.page) - 1)) })}>Previous</button>
      <span>Page {page.page} of {pageCount}</span>
      <button type="button" onClick={() => onChange({ page: String(Number(page.page) + 1) })}>Next</button>
    </div>
  );
}

function Methodology({ report, timezone }) {
  const quality = report.dataQuality || {};
  const follower = report.engagement?.followerBased?.aggregateRatio;
  const view = report.engagement?.viewBased?.aggregateRatio;
  return (
    <section className="ugc-acct-method">
      <details>
        <summary>Data coverage & methodology</summary>
        <ul>
          <li>Collected content is the stored sample that matches the current filters. Provider-reported followers, following, posts, subscribers, and channel views are lifetime totals from the latest account snapshot.</li>
          <li>The mean gives every contributing item equal weight. The cumulative ratio divides one summed numerator by one denominator.</li>
          <li>Cumulative follower-based ratio: {follower?.status === 'present' ? formatPercent(follower.value) : 'Unavailable'}{follower?.numerator != null ? ` (${formatNumber(follower.numerator)} / ${formatNumber(follower.denominator)})` : ''}.</li>
          <li>Cumulative view-based ratio: {view?.status === 'present' ? formatPercent(view.value) : 'Unavailable'}{view?.numerator != null ? ` (${formatNumber(view.numerator)} / ${formatNumber(view.denominator)})` : ''}.</li>
          <li>Missing likes, comments, views, plays, and duration are excluded. They are not counted as zero.</li>
          <li>Publication dates and the observation cutoff are separate boundaries. Times use {report.posting?.timezone || timezone}.</li>
          <li>The ownership note beside content associations is the stored owner-id comparison. It does not establish an official platform collaboration.</li>
          {report.formats?.shortsClassification?.availability === 'unsupported' ? <li>Shorts classification is unavailable. Content format is not genre.</li> : null}
          {quality.truncated ? <li>This sample is truncated at the most recently published collected items.</li> : null}
          {quality.excludedWithoutObservation ? <li>Content without an observation at the cutoff is excluded from totals.</li> : null}
        </ul>
      </details>
    </section>
  );
}
