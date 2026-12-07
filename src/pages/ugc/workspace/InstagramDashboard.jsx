import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  LuArrowRight,
  LuBadgeCheck,
  LuClapperboard,
  LuGalleryHorizontal,
  LuImage,
  LuInfo,
  LuInstagram,
  LuVideo,
} from 'react-icons/lu';
import { availableCount, coverageCount, formatNumber, formatPercent, formatTimestamp, metricText, textValue } from '../analytics/format';
import OriginalLinkActions, { OriginalThumb } from '../OriginalLink.jsx';
import { resolveThumbnail } from '../originalLink.js';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const SERIES = ['var(--ia-accent)', 'var(--ia-series-2)', 'var(--ia-series-3)', 'var(--ia-slate)'];

function initials(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'IG';
  return `${parts[0][0] || ''}${parts[1]?.[0] || ''}`.toUpperCase();
}

function presentNumber(metric) {
  if (!metric || (metric.availability !== 'present' && metric.availability !== 'zero')) return null;
  return typeof metric.value === 'number' && Number.isFinite(metric.value) ? metric.value : null;
}

function publicUrl(value) {
  const url = typeof value === 'string' ? value : textValue(value);
  return /^https:\/\/\S+$/i.test(url || '') ? url : '';
}

function formatLabel(format) {
  const label = String(format || '').replace(/[_-]+/g, ' ').trim();
  if (!label || label === 'unknown') return 'Unknown format';
  return label.charAt(0).toUpperCase() + label.slice(1);
}

function shortDate(value, timezone) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', timeZone: timezone }).format(date);
}

function shareText(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  if (Number.isInteger(value)) return `${value}%`;
  return formatPercent(value);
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
  if (full) return { label: full, full: stored, fallback: false };
  const format = item.format ? formatLabel(item.format) : '';
  const date = shortDate(item.publishedAt, timezone);
  if (format && date) return { label: `${format} · ${date}`, full: item.platformContentId || '', fallback: true };
  if (format) return { label: format, full: item.platformContentId || '', fallback: true };
  return { label: 'Untitled content', full: item.platformContentId || '', fallback: true };
}

function rankedValue(item, sort) {
  const metric = sort === 'comments' ? item.comments : sort === 'views' ? item.views : item.likes;
  return presentNumber(metric);
}

function rateValue(engagement) {
  const mean = engagement?.meanOfIndividualRates;
  if (mean?.status === 'present' && typeof mean.value === 'number') return formatPercent(mean.value);
  return metricText({ availability: engagement?.status || mean?.status || 'missing' });
}

function averageLine(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 'Average unavailable';
  return `Average ${formatNumber(value)}`;
}

function viewsLine(count) {
  if (typeof count !== 'number') return 'Missing views are excluded';
  if (count === 1) return 'Views available for one item';
  return `Views available for ${formatNumber(count)} items`;
}

function viewCoverage(views) {
  if (!views) return '';
  return `Views available for ${formatNumber(availableCount(views))} of ${formatNumber(coverageCount(views))} collected items.`;
}

function fullHours(rows) {
  const counts = new Map((rows || []).map((row) => [Number(row.hour), Number(row.count) || 0]));
  return Array.from({ length: 24 }, (_, hour) => ({ hour, count: counts.get(hour) || 0 }));
}

function hourTone(count, max) {
  if (!count || !max) return 'var(--ia-track)';
  const ratio = count / max;
  if (ratio >= 0.85) return 'var(--ia-accent)';
  if (ratio >= 0.45) return 'var(--ia-series-2)';
  return 'var(--ia-series-3)';
}

function revealMethodology() {
  const node = document.getElementById('ig-methodology');
  if (!node) return;
  node.open = true;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  node.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'nearest' });
  node.querySelector('summary')?.focus();
}

function FormatIcon({ format }) {
  const props = { size: 15, 'aria-hidden': true };
  if (format === 'carousel') return <LuGalleryHorizontal {...props} />;
  if (format === 'reel') return <LuClapperboard {...props} />;
  if (format === 'video') return <LuVideo {...props} />;
  return <LuImage {...props} />;
}

function Avatar({ name, src }) {
  const [failed, setFailed] = useState(false);
  if (src && !failed) {
    return <img className="ugc-ig-avatar" src={src} alt="" onError={() => setFailed(true)} />;
  }
  return <span className="ugc-ig-avatar" aria-hidden="true">{initials(name)}</span>;
}

function Panel({ title, detail, children, action, className = '', tone = '' }) {
  return (
    <section className={`ugc-panel ugc-ig-panel ${tone} ${className}`.trim()}>
      <div className="ugc-ig-panel-head">
        <div>
          <h2>{title}</h2>
          {detail ? <p>{detail}</p> : null}
        </div>
        {action || null}
      </div>
      {children}
    </section>
  );
}

function AccountList({ rows, selectedId, onSelect }) {
  if (rows.length < 2) return null;
  return (
    <section className="ugc-ig-accounts" aria-label="Instagram accounts">
      <header className="ugc-ig-accounts-head">
        <h2>Accounts</h2>
        <span>{rows.length} connected</span>
      </header>
      <ul>
        {rows.map((row) => {
          const active = row.account.accountId === selectedId;
          const followers = presentNumber(row.account.followers);
          const engagement = row.account.averageEngagement?.value;
          const handle = metricText(row.account.handle).replace(/^@/, '');
          return (
            <li key={row.account.accountId}>
              <button type="button" className={active ? 'is-selected' : ''} onClick={() => onSelect(row.account.accountId)} aria-pressed={active}>
                <span className="ugc-avatar" aria-hidden="true">{initials(row.creator.displayName)}</span>
                <span className="ugc-ig-acc-id">
                  <strong>{row.creator.displayName}</strong>
                  <em>@{handle}</em>
                </span>
                <span className="ugc-ig-acc-stats">
                  <span>
                    <small>Followers</small>
                    <b>{followers == null ? metricText(row.account.followers) : formatNumber(followers)}</b>
                  </span>
                  <span>
                    <small>Collected / reported</small>
                    <b>{row.account.collected ?? 'Unavailable'} / {metricText(row.account.providerReportedContentCount)}</b>
                  </span>
                  <span>
                    <small>Mean engagement</small>
                    <b>{typeof engagement === 'number' ? formatPercent(engagement) : '—'}</b>
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Profile({ row, report, timezone }) {
  const overview = report?.accountOverview;
  const provider = overview?.providerReported;
  const collected = overview?.collected;
  const name = overview?.creator?.displayName || row?.creator?.displayName || 'Instagram account';
  const handle = textValue(overview?.profile?.handle) || textValue(row?.account?.handle);
  const verified = overview?.account?.identityStatus === 'verified';
  const pending = overview?.account?.identityStatus === 'pending_verification';
  const observations = report?.growth?.account?.followers?.observations ?? 0;
  const historicalLimited = !report || report.dataQuality?.historicalSufficiency?.followers === 'insufficient_data' || observations < 2;
  const observedAt = overview?.observation?.accountObservedAt || overview?.observation?.latestObservedAt;
  const avatar = publicUrl(overview?.profile?.avatarUrl) || publicUrl(overview?.account?.avatarUrl) || publicUrl(row?.account?.avatarUrl);
  const metrics = [
    ['Followers', provider ? metricText(provider.followers) : 'Unavailable', 'Provider-reported'],
    ['Following', provider ? metricText(provider.following) : 'Unavailable', 'Provider-reported'],
    ['Provider-reported posts', provider ? metricText(provider.contentCount) : 'Unavailable', 'Lifetime total'],
    ['Collected content', collected ? formatNumber(collected.tracked) : 'Unavailable', 'In this sample'],
  ];
  const growth = observations <= 1
    ? 'Historical growth unavailable: only one observation.'
    : historicalLimited
      ? 'Historical growth unavailable.'
      : 'Historical growth is available from multiple observations.';
  const notes = [
    `Latest account observation: ${formatTimestamp(observedAt, timezone)}.`,
    growth,
  ];
  if (report?.dataQuality?.partialCollection) notes.push('Collected content is not complete account history.');
  return (
    <section className="ugc-panel ugc-ig-profile">
      <div className="ugc-ig-profile-main">
        <div className="ugc-ig-id">
          <Avatar name={name} src={avatar} />
          <div className="ugc-ig-id-copy">
            <h2 title={name}>{name}</h2>
            <p className="ugc-ig-handle">
              <LuInstagram size={13} aria-hidden="true" />
              <span>{handle ? `@${handle.replace(/^@/, '')}` : 'Handle unavailable'}</span>
            </p>
            <p className="ugc-ig-verify" title="Identity verification stored in GuideXpert. This is not an Instagram verification badge.">
              {verified ? <LuBadgeCheck size={14} aria-hidden="true" /> : <i className={`ugc-dot${pending ? ' is-wait' : ''}`} aria-hidden="true" />}
              <span>{verified ? 'Verified in GuideXpert' : pending ? 'Pending verification' : 'Verification unavailable'}</span>
            </p>
          </div>
        </div>
        <div className="ugc-ig-metrics" aria-label="Audience">
          {metrics.map(([label, value, detail]) => (
            <article key={label}>
              <strong>{value}</strong>
              <span>{label}</span>
              <em>{detail}</em>
            </article>
          ))}
        </div>
      </div>
      <p className="ugc-ig-foot">{notes.join(' ')}</p>
    </section>
  );
}

function Engagement({ report }) {
  const follower = report.engagement?.followerBased;
  const view = report.engagement?.viewBased;
  const coverage = viewCoverage(report.dataQuality?.metrics?.views);
  return (
    <section className="ugc-panel ugc-ig-panel ugc-ig-intel">
      <div className="ugc-ig-panel-head">
        <div>
          <h2>Engagement intelligence</h2>
          <p>Mean of individual rates. Each collected item has equal weight.</p>
        </div>
      </div>
      <div className="ugc-ig-intel-metrics">
        <article>
          <strong>{rateValue(follower)}</strong>
          <span>Follower-based mean</span>
          {follower?.contributingCount != null ? <em>{formatNumber(follower.contributingCount)} items in the mean</em> : null}
        </article>
        <article>
          <strong>{rateValue(view)}</strong>
          <span>View-based mean</span>
          <em>Missing views are excluded</em>
        </article>
      </div>
      {coverage ? <p className="ugc-ig-intel-note">{coverage}</p> : null}
      <button type="button" className="ugc-ig-textbtn" onClick={revealMethodology}>
        How these rates are calculated
      </button>
    </section>
  );
}

function Observations({ report }) {
  const performance = report.performance;
  const misaligned = report.engagement?.denominatorAlignment?.aligned === false;
  return (
    <Panel title="Content observations" detail="Stored interactions across the collected sample.">
      <div className="ugc-ig-obs-metrics">
        <article>
          <strong>{formatNumber(performance.likes?.sum)}</strong>
          <span>Observed likes</span>
          <em>{averageLine(performance.likes?.average)}</em>
        </article>
        <article>
          <strong>{formatNumber(performance.comments?.sum)}</strong>
          <span>Observed comments</span>
          <em>{averageLine(performance.comments?.average)}</em>
        </article>
        <article>
          <strong>{formatNumber(performance.views?.sum)}</strong>
          <span>Observed views</span>
          <em>{viewsLine(performance.views?.contributingCount)}</em>
        </article>
      </div>
      {misaligned ? <p className="ugc-ig-note">The account observation time does not match the content observation time.</p> : null}
    </Panel>
  );
}

function RankedContent({ report, timezone, sort, onSort }) {
  const top = report.performance?.topPerforming || {};
  const items = top.items || [];
  const ranked = items.map((item) => ({ item, value: rankedValue(item, sort) })).filter((entry) => entry.value != null);
  const max = ranked.reduce((peak, entry) => Math.max(peak, entry.value), 0);
  const unit = sort === 'comments' ? 'comments' : sort === 'views' ? 'views' : 'likes';
  const views = report.dataQuality?.metrics?.views;
  return (
    <Panel
      title="Top-performing content"
      detail="Ranked within the collected sample."
      action={(
        <div className="ugc-ig-switch" role="group" aria-label="Ranking metric">
          {['likes', 'comments', 'views'].map((metric) => (
            <button key={metric} type="button" className={sort === metric ? 'is-selected' : ''} aria-pressed={sort === metric} onClick={() => onSort(metric)}>
              {metric.charAt(0).toUpperCase() + metric.slice(1)}
            </button>
          ))}
        </div>
      )}
    >
      {sort === 'views' && views ? (
        <p className="ugc-ig-note">
          Views recorded for {formatNumber(availableCount(views))} of {formatNumber(coverageCount(views))}. Items without a stored view count are excluded and are not ranked as zero.
        </p>
      ) : null}
      {ranked.length === 0 ? <p className="ugc-empty">No usable {unit} counts in this sample.</p> : (
        <ol className="ugc-ig-rank">
          {ranked.map(({ item, value }, index) => {
            const presentation = contentLabel(item, timezone);
            const date = shortDate(item.publishedAt, timezone);
            const relationship = item.relationship === 'collaborator' ? 'Collaborator-associated' : item.relationship === 'owned' ? 'Owned' : '';
            const meta = [
              presentation.fallback ? '' : formatLabel(item.format),
              presentation.fallback ? '' : date,
              relationship,
            ].filter(Boolean).join(' · ');
            const width = max ? (value / max) * 100 : 0;
            const body = (
              <>
                <span className="ugc-ig-index">{String(index + 1).padStart(2, '0')}</span>
                {resolveThumbnail(item.thumbnail)
                  ? <OriginalThumb thumbnail={item.thumbnail} platform={item.platform} format={item.format} size="sm" />
                  : <span className="ugc-ig-thumb" aria-hidden="true"><FormatIcon format={item.format} /></span>}
                <span className="ugc-ig-rank-copy">
                  <strong title={presentation.full || undefined}>{presentation.label}</strong>
                  <em>{meta}</em>
                </span>
                <span className="ugc-ig-meter" aria-hidden="true" title={`${formatNumber(value)} ${unit}`}>
                  <i className={value === max ? 'is-lead' : ''} style={{ width: `${width}%` }} />
                </span>
                <span className="ugc-ig-rank-value">{formatNumber(value)}<span className="ugc-sr"> {unit}</span></span>
              </>
            );
            return (
              <li key={item.contentId || item.platformContentId || index}>
                {item.contentId ? <Link to={`/ugc/admin/content/${item.contentId}`}>{body}</Link> : <div>{body}</div>}
                <p className="ugc-orig-rank">
                  <OriginalLinkActions variant="text" permalink={item.permalink} platform={item.platform || 'instagram'} format={item.format} />
                </p>
              </li>
            );
          })}
        </ol>
      )}
      {top.rankedCount > ranked.length ? <p className="ugc-ig-note">Showing {ranked.length} of {formatNumber(top.rankedCount)} ranked items in this sample.</p> : null}
    </Panel>
  );
}

function ContentComposition({ report }) {
  const items = report.formats?.items || [];
  const visible = items.filter((item) => item.count > 0);
  const total = visible.reduce((sum, item) => sum + item.count, 0);
  const label = visible.map((item) => `${formatLabel(item.format)} ${shareText(item.percentage) || ''}`.trim()).join(', ');
  return (
    <Panel title="Content composition" detail="Distribution across collected content.">
      {total === 0 ? <p className="ugc-empty">No collected content in this sample.</p> : (
        <>
          <div className="ugc-ig-seg" role="img" aria-label={label}>
            {visible.map((item, index) => (
              <span key={item.format} style={{ width: `${(item.count / total) * 100}%`, background: SERIES[index % SERIES.length] }} />
            ))}
          </div>
          <ul className="ugc-ig-legend">
            {visible.map((item, index) => (
              <li key={item.format}>
                <i style={{ background: SERIES[index % SERIES.length] }} />
                <span>{formatLabel(item.format)}</span>
                <b>{formatNumber(item.count)} · {shareText(item.percentage) || '—'}</b>
              </li>
            ))}
          </ul>
        </>
      )}
    </Panel>
  );
}

function ContentAssociations({ report }) {
  const collected = report.accountOverview?.collected || {};
  return (
    <Panel title="Content associations" detail="Ownership within the collected sample.">
      <div className="ugc-ig-assoc">
        <article>
          <strong>{formatNumber(collected.owned)}</strong>
          <span>Owned</span>
        </article>
        <article>
          <strong>{formatNumber(collected.collaboratorAssociated)}</strong>
          <span>Collaborator-associated</span>
        </article>
      </div>
      <p className="ugc-ig-note">A different owner id indicates an ownership difference. It does not establish an official collaboration.</p>
    </Panel>
  );
}

function Publishing({ report, timezone }) {
  const posting = report.posting || {};
  const weekdays = posting.weekdayDistribution || [];
  const sourceHours = posting.hourDistribution || [];
  const ordered = WEEKDAYS.map((name) => weekdays.find((row) => row.weekday === name) || (weekdays.length ? { weekday: name, count: 0 } : null)).filter(Boolean);
  const hours = sourceHours.length ? fullHours(sourceHours) : [];
  const weekMax = ordered.reduce((peak, row) => Math.max(peak, row.count || 0), 0);
  const hourMax = hours.reduce((peak, row) => Math.max(peak, row.count || 0), 0);
  const zone = posting.timezone || timezone;
  const detail = `${posting.label === 'observed_sample' ? 'Collected sample, not complete posting history.' : 'The collected publications match the provider-reported count.'} Latest publication: ${formatTimestamp(posting.latestPublishedAt, timezone)}. Times use ${zone}.`;
  return (
    <Panel className="ugc-ig-section" title="Publishing patterns" detail={detail}>
      <div className="ugc-ig-publish">
        <section>
          <h3>Weekday</h3>
          {ordered.length === 0 ? <p className="ugc-empty">No observed publications in this sample.</p> : (
            <div className="ugc-ig-week" role="img" aria-label={ordered.map((row) => `${row.weekday} ${row.count}`).join(', ')}>
              {ordered.map((row) => (
                <div key={row.weekday} className="ugc-ig-week-col" title={`${row.weekday}: ${row.count}`}>
                  <div className="ugc-ig-plot">
                    {row.count > 0 ? <span className={row.count === weekMax ? 'is-peak' : ''} style={{ height: `${Math.round((row.count / weekMax) * 84)}px` }} /> : null}
                  </div>
                  <em>{row.weekday}</em>
                  <strong>{row.count}</strong>
                </div>
              ))}
            </div>
          )}
        </section>
        <section>
          <h3>Hour</h3>
          {hours.length === 0 ? <p className="ugc-empty">No observed publications in this sample.</p> : (
            <>
              <div className="ugc-ig-hours" role="img" aria-label="Publication hour">
                {hours.map((row) => {
                  const label = `${String(row.hour).padStart(2, '0')}:00`;
                  return (
                    <span key={row.hour} title={`${label} · ${row.count}`} style={{ '--tone': hourTone(row.count, hourMax) }} />
                  );
                })}
              </div>
              <div className="ugc-ig-hour-scale" aria-hidden="true">
                <span>00:00</span>
                <span>06:00</span>
                <span>12:00</span>
                <span>18:00</span>
              </div>
              <p className="ugc-ig-hour-caption">Each cell is one hour. Color intensity is the publication count.</p>
              <ul className="ugc-sr">
                {hours.map((row) => (
                  <li key={row.hour}>{String(row.hour).padStart(2, '0')}:00, {row.count} {row.count === 1 ? 'post' : 'posts'}</li>
                ))}
              </ul>
            </>
          )}
        </section>
      </div>
    </Panel>
  );
}

function Unavailable({ label }) {
  return <span title={label}>—<span className="ugc-sr"> {label}</span></span>;
}

function FormatTable({ report }) {
  const items = report.formats?.items || [];
  return (
    <Panel className="ugc-ig-section" title="Format performance" detail="Averages use stored observations for that format. A missing average is not zero.">
      {items.length === 0 ? <p className="ugc-empty">No format observations in this sample.</p> : (
        <div className="ugc-table-wrap">
          <table className="ugc-table ugc-ig-table">
            <caption className="ugc-sr">Content format performance</caption>
            <thead>
              <tr>
                <th scope="col">Format</th>
                <th scope="col">Collected items</th>
                <th scope="col">Share</th>
                <th scope="col">Average likes</th>
                <th scope="col">Average views</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => {
                const share = shareText(item.percentage);
                const likesMissing = item.likes?.average == null;
                const viewsMissing = item.views?.average == null;
                return (
                  <tr key={item.format}>
                    <th scope="row">
                      <span className="ugc-ig-format"><FormatIcon format={item.format} /> {formatLabel(item.format)}</span>
                    </th>
                    <td>{formatNumber(item.count)}</td>
                    <td>
                      <span className="ugc-ig-share">
                        <i style={{ '--share': `${Math.max(0, Math.min(100, item.percentage || 0))}%` }} />
                        {share || <Unavailable label="Share unavailable" />}
                      </span>
                    </td>
                    <td>{likesMissing ? <Unavailable label="No usable like observations for this format" /> : formatNumber(item.likes.average)}</td>
                    <td>{viewsMissing ? <Unavailable label="No usable view observations for this format" /> : formatNumber(item.views.average)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}

function ratioText(aggregate) {
  if (aggregate?.status !== 'present') return 'Unavailable';
  const ratio = formatPercent(aggregate.value);
  if (aggregate.numerator == null) return ratio;
  return `${ratio} (${formatNumber(aggregate.numerator)} / ${formatNumber(aggregate.denominator)})`;
}

function Methodology({ report }) {
  const quality = report.dataQuality || {};
  const views = quality.metrics?.views;
  const collected = report.accountOverview?.collected;
  const follower = report.engagement?.followerBased;
  const view = report.engagement?.viewBased;
  const parts = [];
  if (typeof collected?.tracked === 'number') parts.push(`${formatNumber(collected.tracked)} collected items`);
  if (views) parts.push(`Views available for ${availableCount(views)} of ${coverageCount(views)}`);
  if (quality.historicalSufficiency?.followers === 'insufficient_data') parts.push('Limited historical observations');
  const limits = [];
  if (quality.partialCollection) limits.push('Collected content is not complete account history.');
  if (quality.truncated) limits.push('This sample is truncated at the most recently published collected items.');
  if (quality.excludedWithoutObservation) limits.push('Content without an observation at the cutoff is excluded from totals.');
  limits.push('Missing likes, comments, and views are excluded rather than counted as zero.');
  return (
    <section className="ugc-ig-method">
      {parts.length ? <p className="ugc-ig-method-lead">{parts.join(' · ')}</p> : null}
      <details id="ig-methodology">
        <summary><LuInfo size={16} aria-hidden="true" /> Data coverage & methodology</summary>
        <div className="ugc-ig-method-grid">
          <article>
            <h3>Engagement formulas</h3>
            <p>The mean of individual rates gives every contributing item equal weight. The cumulative ratio divides one summed numerator by one denominator. A cumulative ratio above 100% is not the percentage of unique followers who engaged.</p>
            <p>Mean individual follower-based engagement: {rateValue(follower)}{follower?.contributingCount != null ? ` across ${formatNumber(follower.contributingCount)} items` : ''}.</p>
            <p>Cumulative follower-based ratio: {ratioText(follower?.aggregateRatio)}.</p>
            <p>Mean individual view-based engagement: {rateValue(view)}.</p>
            <p>Cumulative view-based ratio: {ratioText(view?.aggregateRatio)}.</p>
          </article>
          <article>
            <h3>Observation coverage</h3>
            <p>{views ? viewCoverage(views) : 'View coverage is unavailable.'} {limits.join(' ')}</p>
            {report.engagement?.denominatorAlignment?.aligned === false ? <p>The account observation time does not match the content observation time.</p> : null}
            <p>Historical growth requires more than one account observation. {quality.historicalSufficiency?.followers === 'insufficient_data' ? 'Follower history is currently insufficient.' : 'Follower history meets the stored sufficiency check.'}</p>
          </article>
          <article>
            <h3>Ownership and classification</h3>
            <p>
              {collected ? `${formatNumber(collected.owned)} owned and ${formatNumber(collected.collaboratorAssociated)} collaborator-associated in this sample. ` : ''}
              {quality.ownershipLimitation || 'A different owner id is evidence of an ownership difference. It is not proof of an official collaboration.'}
            </p>
            <p>
              {report.formats?.shortsClassification?.availability === 'unsupported' ? 'Classification is unavailable. ' : ''}
              Reel, image, carousel, and video describe format, not genre. Content composition is the collected format distribution.
            </p>
            <p>{report.genres?.availability === 'present' ? `Stored dominant genre ${report.genres.dominant?.genre || 'unavailable'}. Classified ${report.genres.sample?.classified ?? 0} of ${report.genres.sample?.content ?? 0} collected items. This sample is not the whole library.` : 'Stored genre classification is unavailable for this account. No genre has been assigned.'}</p>
          </article>
          <article>
            <h3>Provider-reported counts</h3>
            <p>Followers, following, and provider-reported posts are lifetime totals supplied by the provider. They are not calculated from the collected sample.</p>
            <p>Ranking by likes, comments, or views compares stored observations in this sample. It is not a measure of overall content quality.</p>
          </article>
        </div>
      </details>
    </section>
  );
}

export default function InstagramDashboard({
  loading,
  error,
  reportError,
  rows,
  directory,
  selected,
  report,
  timezone,
  search,
  sort,
  onSelect,
  onSort,
  onPage,
  onRetry,
}) {
  const page = Number(directory?.page) || 1;
  const pageSize = Number(directory?.pageSize) || 10;
  const total = Number(directory?.total) || rows.length;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const accountId = report?.accountOverview?.account?.id;
  return (
    <div className="ugc-stack ugc-ig">
      <header className="ugc-intro ugc-ig-head">
        <div>
          <h1>Instagram analytics</h1>
          <p>Audience intelligence, engagement, and content performance.</p>
        </div>
        {accountId ? (
          <Link className="ugc-btn" to={`/ugc/admin/accounts/${accountId}${search ? `?${search}` : ''}`}>
            Open account analytics <LuArrowRight size={15} aria-hidden="true" />
          </Link>
        ) : null}
      </header>

      {loading ? <div className="ugc-skel is-strip" role="status" aria-label="Loading Instagram analytics" /> : null}
      {!loading && error ? (
        <section className="ugc-panel ugc-ig-state" role="alert">
          <h2>Unable to load Instagram analytics</h2>
          <p>{error}</p>
          <button type="button" className="ugc-btn" onClick={onRetry}>Try again</button>
        </section>
      ) : null}
      {!loading && !error && !selected ? (
        <section className="ugc-panel ugc-ig-state">
          <h2>No matching Instagram accounts</h2>
          <p>Try a different creator or username search.</p>
        </section>
      ) : null}
      {!loading && !error && selected ? (
        <>
          <AccountList rows={rows} selectedId={selected.account.accountId} onSelect={onSelect} />
          {total > pageSize ? (
            <nav className="ugc-pager" aria-label="Instagram accounts">
              <p>{total} accounts</p>
              <div className="ugc-pager-controls">
                <button type="button" className="ugc-btn" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</button>
                <span>Page {page} of {pageCount}</span>
                <button type="button" className="ugc-btn" disabled={page >= pageCount} onClick={() => onPage(page + 1)}>Next</button>
              </div>
            </nav>
          ) : null}
          {!report && !reportError ? <div className="ugc-skel is-table" role="status" aria-label="Loading account analytics" /> : null}
          {reportError ? (
            <section className="ugc-panel ugc-ig-state" role="alert">
              <h2>Unable to load this account</h2>
              <p>{reportError}</p>
              <button type="button" className="ugc-btn" onClick={onRetry}>Try again</button>
            </section>
          ) : null}
          {report ? (
            <>
              <Profile row={selected} report={report} timezone={timezone} />
              <div className="ugc-ig-board">
                <div className="ugc-ig-c5"><Engagement report={report} /></div>
                <div className="ugc-ig-c7"><Observations report={report} /></div>
              </div>
              <div className="ugc-ig-board">
                <div className="ugc-ig-c7"><RankedContent report={report} timezone={timezone} sort={sort || 'likes'} onSort={onSort} /></div>
                <div className="ugc-ig-c5 ugc-ig-col">
                  <ContentComposition report={report} />
                  <ContentAssociations report={report} />
                </div>
              </div>
              <Publishing report={report} timezone={timezone} />
              <FormatTable report={report} />
              <Methodology report={report} />
            </>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
