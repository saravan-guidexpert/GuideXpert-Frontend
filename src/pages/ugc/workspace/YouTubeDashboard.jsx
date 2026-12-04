import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  LuArrowUpRight,
  LuBadgeCheck,
  LuInfo,
  LuLock,
  LuVideo,
  LuYoutube,
} from 'react-icons/lu';
import { availableCount, coverageCount, formatNumber, formatPercent, formatTimestamp, metricText, textValue } from '../analytics/format';
import OriginalLinkActions from '../OriginalLink.jsx';
import { resolveThumbnail } from '../originalLink.js';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function initials(name) {
  const parts = String(name || '').replace(/^@/, '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'YT';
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

function compactAudience(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (abs < 1000000) return formatNumber(value);
  const units = [[1e12, 'T', 2], [1e9, 'B', 2], [1e6, 'M', 1]];
  for (const [scale, suffix, digits] of units) {
    if (abs >= scale) {
      const scaled = (abs / scale).toFixed(digits).replace(/\.?0+$/, '');
      return `${sign}${scaled}${suffix}`;
    }
  }
  return formatNumber(value);
}

function audienceFigure(metric) {
  const fallback = metricText(metric);
  if (!metric || (metric.availability !== 'present' && metric.availability !== 'zero') || typeof metric.value !== 'number') {
    return { text: fallback, title: fallback };
  }
  const exact = formatNumber(metric.value);
  return { text: compactAudience(metric.value) || exact, title: exact };
}

function plainFigure(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return { text: 'Unavailable', title: 'Unavailable' };
  const exact = formatNumber(value);
  return { text: compactAudience(value) || exact, title: exact };
}

function exactFigure(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return { text: 'Unavailable', title: 'Unavailable' };
  const exact = formatNumber(value);
  return { text: exact, title: exact };
}

function shareText(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  if (Number.isInteger(value)) return `${value}%`;
  return formatPercent(value);
}

function rateValue(engagement) {
  const mean = engagement?.meanOfIndividualRates;
  if (mean?.status === 'present' && typeof mean.value === 'number') return formatPercent(mean.value);
  if (engagement?.status === 'hidden') return 'Hidden';
  if (engagement?.status === 'unsupported') return 'Unsupported';
  if (engagement?.status === 'zero_denominator') return 'Unavailable';
  return 'Unavailable';
}

function ratioText(aggregate) {
  if (!aggregate || aggregate.status !== 'present') return 'Unavailable';
  const ratio = formatPercent(aggregate.value);
  if (aggregate.numerator == null || aggregate.denominator == null) return ratio;
  return `${ratio} (${formatNumber(aggregate.numerator)} / ${formatNumber(aggregate.denominator)})`;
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
  const day = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: timezone }).format(date);
  const time = new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: timezone }).format(date);
  return { compact: `${day} · ${time}`, full: formatTimestamp(value, timezone) };
}

function handleText(metric) {
  const value = textValue(metric);
  if (!value) return '';
  return `@${value.replace(/^@/, '')}`;
}

function durationPresentation(seconds) {
  if (typeof seconds !== 'number' || !Number.isFinite(seconds)) return null;
  const shown = formatNumber(seconds);
  const minutes = Math.floor(Math.abs(seconds) / 60);
  const remainder = Math.abs(seconds) - minutes * 60;
  const detail = minutes > 0 ? `${minutes} min ${formatNumber(remainder)} sec` : `${shown} seconds`;
  return { text: `${shown}s`, title: detail };
}

function rowDuration(metric) {
  const value = presentNumber(metric);
  if (value == null) return '';
  return `${formatNumber(value)}s`;
}

function formatLabel(format) {
  const label = String(format || '').replace(/[_-]+/g, ' ').trim();
  if (!label || label === 'unknown') return 'Unknown format';
  return label.charAt(0).toUpperCase() + label.slice(1);
}

function videoTitle(item) {
  return textValue(item.title) || textValue(item.caption) || '';
}

function fullHours(rows) {
  const counts = new Map((rows || []).map((row) => [Number(row.hour), Number(row.count) || 0]));
  return Array.from({ length: 24 }, (_, hour) => ({ hour, count: counts.get(hour) || 0 }));
}

function hourTone(count, max) {
  if (!count || !max) return 'var(--ya-track)';
  const ratio = count / max;
  if (ratio >= 0.999) return 'var(--ya-accent)';
  if (ratio >= 0.45) return 'var(--ya-series-2)';
  return 'var(--ya-series-3)';
}

function revealMethodology() {
  const node = document.getElementById('yt-methodology');
  if (!node) return;
  node.open = true;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  node.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'nearest' });
  node.querySelector('summary')?.focus();
}

function withheld(value) {
  return value?.status === 'withheld' || value?.reason === 'derived_analytics_approval_pending';
}

function historyNote(report) {
  const growth = report?.growth?.account?.subscribers;
  if (withheld(growth) || withheld(report?.growth)) return 'Historical growth is withheld until derived analytics are approved.';
  const observations = growth?.observations ?? 0;
  if (growth?.status === 'present' && observations >= 2 && typeof growth.absolute === 'number') {
    return `Subscriber change ${formatNumber(growth.absolute)} across ${formatNumber(observations)} account observations.`;
  }
  if (observations === 1) return 'Historical growth unavailable — only one account observation.';
  return 'Historical growth unavailable.';
}

function sampleNote(report) {
  const collected = report?.accountOverview?.collected?.tracked;
  const reported = presentNumber(report?.accountOverview?.providerReported?.contentCount);
  if (report?.dataQuality?.partialCollection && reported != null && typeof collected === 'number') {
    return `${formatNumber(collected)} collected of ${formatNumber(reported)} reported videos. This sample is not the complete channel history.`;
  }
  if (report?.posting?.historyComplete) return 'Collected videos match the provider-reported count.';
  return 'Figures describe the analyzed collected sample.';
}

function Panel({ title, detail, children, action, className = '' }) {
  return (
    <section className={`ugc-panel ugc-yt-panel ${className}`.trim()}>
      <div className="ugc-yt-panel-head">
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

function Avatar({ name, src }) {
  const [failed, setFailed] = useState(false);
  if (src && !failed) return <img className="ugc-yt-avatar" src={src} alt="" onError={() => setFailed(true)} />;
  return <span className="ugc-yt-avatar" aria-hidden="true">{initials(name)}</span>;
}

function Thumb({ item }) {
  const src = resolveThumbnail(item.thumbnail) || publicUrl(item.thumbnailUrl);
  const [failed, setFailed] = useState(false);
  if (src && !failed) return <img className="ugc-yt-thumb" src={src} alt="" onError={() => setFailed(true)} />;
  return <span className="ugc-yt-thumb" aria-hidden="true"><LuVideo size={18} /></span>;
}

function ChannelPicker({ rows, selectedId, onSelect }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const rootRef = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    function onPointer(event) {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    }
    function onKey(event) {
      if (event.key === 'Escape') setOpen(false);
    }
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);
  if (rows.length < 2) return null;
  const selected = rows.find((row) => row.account.accountId === selectedId) || rows[0];
  const needle = query.trim().toLowerCase();
  const filtered = rows.filter((row) => {
    const hay = [
      textValue(row.account.displayName),
      textValue(row.account.handle),
      row.creator?.displayName,
      row.account.accountId,
    ].join(' ').toLowerCase();
    return hay.includes(needle);
  });
  const selectedName = textValue(selected.account.displayName) || handleText(selected.account.handle) || 'YouTube channel';
  return (
    <div className="ugc-yt-picker" ref={rootRef}>
      <button
        type="button"
        className="ugc-yt-picker-btn"
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-label={`Select channel, ${selectedName}, account ${selected.account.accountId}`}
        onClick={() => setOpen((value) => !value)}
      >
        <span>{selectedName}</span>
        <i aria-hidden="true" />
      </button>
      {open ? (
        <div className="ugc-yt-picker-menu">
          <input
            aria-label="Find a channel"
            value={query}
            placeholder="Find a channel"
            onChange={(event) => setQuery(event.target.value)}
          />
          <ul role="listbox" aria-label="YouTube channels">
            {filtered.length === 0 ? <li className="ugc-yt-picker-empty">No channel matches.</li> : null}
            {filtered.map((row) => {
              const active = row.account.accountId === selectedId;
              const name = textValue(row.account.displayName) || 'Channel name unavailable';
              const handle = handleText(row.account.handle) || 'Handle unavailable';
              const creator = row.creator?.displayName || 'Creator unavailable';
              const subscribers = audienceFigure(row.account.subscribers);
              return (
                <li key={row.account.accountId}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={active}
                    className={active ? 'is-selected' : ''}
                    onClick={() => {
                      onSelect(row.account.accountId);
                      setOpen(false);
                      setQuery('');
                    }}
                  >
                    <span className="ugc-yt-picker-avatar" aria-hidden="true">{initials(textValue(row.account.displayName) || creator)}</span>
                    <span>
                      <strong>{name}</strong>
                      <em>{handle} · {creator}</em>
                      <em title={row.account.accountId}>{subscribers.text} subscribers · {row.account.accountId}</em>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

function Profile({ row, report, timezone, rows, onSelect, scoped }) {
  const overview = report.accountOverview;
  const provider = overview?.providerReported;
  const collected = overview?.collected;
  const channelName = textValue(overview?.profile?.displayName);
  const handle = handleText(overview?.profile?.handle) || handleText(row?.account?.handle);
  const creatorName = overview?.creator?.displayName || row?.creator?.displayName || '';
  const title = channelName || 'Channel name unavailable';
  const avatar = publicUrl(overview?.profile?.avatarUrl) || publicUrl(overview?.account?.avatarUrl) || publicUrl(row?.account?.avatarUrl);
  const identity = overview?.account?.identityStatus;
  const verified = identity === 'verified';
  const pending = identity === 'pending_verification';
  const observed = stampParts(overview?.observation?.accountObservedAt || overview?.observation?.latestObservedAt, timezone);
  const metrics = [
    ['Subscribers', provider ? audienceFigure(provider.subscribers) : { text: 'Unavailable', title: 'Unavailable' }],
    ['Lifetime views', provider ? audienceFigure(provider.totalViews) : { text: 'Unavailable', title: 'Unavailable' }],
    ['Reported videos', provider ? audienceFigure(provider.contentCount) : { text: 'Unavailable', title: 'Unavailable' }],
    ['Collected videos', plainFigure(collected?.tracked)],
  ];
  return (
    <section className="ugc-panel ugc-yt-profile">
      <div className="ugc-yt-id">
        <Avatar name={channelName || handle || creatorName} src={avatar} />
        <div className="ugc-yt-id-copy">
          <h2 title={channelName || undefined}>{title}</h2>
          <p className="ugc-yt-handle">
            <LuYoutube size={13} aria-hidden="true" />
            <span title={handle || undefined}>{handle || 'Handle unavailable'}</span>
          </p>
          <p className="ugc-yt-meta">
            {identity ? (
              <span className="ugc-yt-verify" title="Identity verification stored in GuideXpert. This is not a YouTube verification badge.">
                {verified ? <LuBadgeCheck size={13} aria-hidden="true" /> : <i className={pending ? 'is-wait' : ''} aria-hidden="true" />}
                <span>{verified ? 'Verified in GuideXpert' : pending ? 'Pending verification' : 'Verification unavailable'}</span>
              </span>
            ) : null}
            {creatorName ? <span className="ugc-yt-creator">Creator · {creatorName}</span> : null}
          </p>
        </div>
      </div>
      <div className="ugc-yt-side">
        <ChannelPicker rows={rows} selectedId={row?.account?.accountId} onSelect={onSelect} />
        <p className="ugc-yt-observe">
          <span>Last observation</span>
          <strong title={observed?.full || 'No observation'}>{observed ? observed.compact : 'No observation'}</strong>
        </p>
      </div>
      <div className="ugc-yt-metrics" aria-label="Channel audience">
        {metrics.map(([label, figure]) => (
          <article key={label} aria-label={`${label}: ${figure.title}`}>
            <strong title={figure.title}>{figure.text}</strong>
            <span>{label}</span>
          </article>
        ))}
      </div>
      <p className="ugc-yt-foot">
        {withheld(report?.growth) || withheld(report?.growth?.account?.subscribers) ? '' : `${historyNote(report)} `}
        {sampleNote(report)}
        {scoped ? ' These figures follow the active content filters.' : ''}
      </p>
    </section>
  );
}

function averageLine(summary) {
  if (typeof summary?.average !== 'number') return 'Average unavailable';
  return `${formatNumber(summary.average)} average per eligible video`;
}

function Performance({ report }) {
  const performance = report.performance || {};
  const engagement = report.engagement?.viewBased;
  const blocked = withheld(performance.views) && withheld(performance.likes) && withheld(engagement);
  if (blocked) return null;
  const misaligned = report.engagement?.denominatorAlignment?.aligned === false;
  const count = engagement?.contributingCount;
  const items = [
    { key: 'views', lead: true, figure: exactFigure(performance.views?.sum), label: 'Observed views', detail: averageLine(performance.views) },
    {
      key: 'rate',
      lead: true,
      figure: { text: rateValue(engagement), title: rateValue(engagement) },
      label: 'View-based mean',
      detail: count == null ? 'Eligible videos unavailable' : `Mean of ${formatNumber(count)} individual video rates`,
    },
    { key: 'likes', figure: exactFigure(performance.likes?.sum), label: 'Observed likes', detail: averageLine(performance.likes) },
    { key: 'comments', figure: exactFigure(performance.comments?.sum), label: 'Observed comments', detail: averageLine(performance.comments) },
  ];
  return (
    <section className="ugc-yt-perf" aria-label="Observed performance">
      <div className="ugc-yt-panel-head">
        <div>
          <h2>Observed performance</h2>
          <p>Collected sample. Separate from lifetime channel views.</p>
        </div>
      </div>
      <div className="ugc-yt-perf-grid">
        {items.map((item) => (
          <article key={item.key} className={item.lead ? 'is-lead' : ''} aria-label={`${item.label}: ${item.figure.title}`}>
            <strong title={item.figure.title}>{item.figure.text}</strong>
            <span>{item.label}</span>
            <em>{item.detail}</em>
          </article>
        ))}
      </div>
      {misaligned ? <p className="ugc-yt-perf-note">The account observation time does not match the video observation time.</p> : null}
    </section>
  );
}

function ratioFigure(aggregate) {
  if (!aggregate || aggregate.status !== 'present') return { text: 'Unavailable', title: 'Unavailable' };
  const ratio = formatPercent(aggregate.value);
  const exact = aggregate.numerator == null || aggregate.denominator == null
    ? ratio
    : `${ratio} (${formatNumber(aggregate.numerator)} / ${formatNumber(aggregate.denominator)})`;
  return { text: ratio, title: exact };
}

function Breakdown({ report }) {
  const view = report.engagement?.viewBased;
  const subscriber = report.engagement?.subscriberBased;
  const coverage = report.dataQuality?.metrics?.views;
  if (withheld(view) && withheld(subscriber)) return null;
  const rows = [
    ['Cumulative view-based ratio', ratioFigure(view?.aggregateRatio)],
    ['Subscriber-based mean', { text: rateValue(subscriber), title: rateValue(subscriber) }],
    ['Cumulative subscriber-based ratio', ratioFigure(subscriber?.aggregateRatio)],
  ];
  return (
    <section className="ugc-panel ugc-yt-panel ugc-yt-break">
      <div className="ugc-yt-panel-head">
        <div>
          <h2>Engagement breakdown</h2>
          <p>Mean and cumulative rates use different denominators.</p>
        </div>
      </div>
      <dl className="ugc-yt-rows">
        {rows.map(([label, figure]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd title={figure.title}>{figure.text}</dd>
          </div>
        ))}
      </dl>
      {coverage ? (
        <p className="ugc-yt-note">Views available for {formatNumber(availableCount(coverage))} of {formatNumber(coverageCount(coverage))} collected videos.</p>
      ) : null}
      <button type="button" className="ugc-yt-textbtn" onClick={revealMethodology}>How these rates are calculated</button>
    </section>
  );
}

function rankedValue(item, sort) {
  if (sort === 'comments') return presentNumber(item.comments);
  if (sort === 'views') return presentNumber(item.views);
  return presentNumber(item.likes);
}

function RankedVideos({ report, timezone, sort, onSort }) {
  const requested = ['likes', 'comments', 'views'].includes(sort) ? sort : 'likes';
  const top = report.performance?.topPerforming || {};
  const active = top.sort || 'likes';
  const pending = !withheld(top) && active !== requested;
  if (withheld(top)) return null;
  const unit = requested === 'comments' ? 'comments' : requested === 'views' ? 'views' : 'likes';
  const items = pending ? [] : (top.items || []);
  const ranked = items.map((item) => ({ item, value: rankedValue(item, active) })).filter((entry) => entry.value != null);
  const max = ranked.reduce((peak, entry) => Math.max(peak, entry.value), 0);
  const views = report.dataQuality?.metrics?.views;
  const action = (
    <div className="ugc-yt-switch" role="group" aria-label="Ranking metric">
      {['likes', 'views', 'comments'].map((metric) => (
        <button key={metric} type="button" className={requested === metric ? 'is-selected' : ''} aria-pressed={requested === metric} onClick={() => onSort(metric)}>
          {metric.charAt(0).toUpperCase() + metric.slice(1)}
        </button>
      ))}
    </div>
  );
  return (
    <Panel title="Top-performing videos" detail={`Ranked within the analyzed collected sample by ${unit}.`} action={action}>
      {requested === 'views' && views ? (
        <p className="ugc-yt-note is-first">
          Views recorded for {formatNumber(availableCount(views))} of {formatNumber(coverageCount(views))}. Videos without a stored view count are excluded.
        </p>
      ) : null}
      {pending ? <p className="ugc-yt-note is-first" role="status">Updating this ranking.</p> : null}
      {!pending && ranked.length === 0 ? <p className="ugc-empty">No usable {unit} counts in this sample.</p> : null}
      {!pending && ranked.length > 0 ? (
        <ol className="ugc-yt-rank">
          {ranked.map(({ item, value }, index) => {
            const title = videoTitle(item);
            const date = shortDate(item.publishedAt, timezone);
            const duration = rowDuration(item.durationSeconds);
            const relationship = item.relationship === 'collaborator' || item.relationship === 'appeared' ? 'Collaborator-associated' : item.relationship === 'owned' ? 'Owned' : '';
            const meta = [date, duration, relationship].filter(Boolean).join(' · ');
            const label = title || [formatLabel(item.format), date].filter(Boolean).join(' · ') || 'Untitled video';
            const tip = [title || label, item.platformContentId].filter(Boolean).join(' · ');
            const width = max > 0 ? (value / max) * 100 : 0;
            const body = (
              <>
                <span className="ugc-yt-index">{String(index + 1).padStart(2, '0')}</span>
                <Thumb item={item} />
                <span className="ugc-yt-rank-copy">
                  <strong title={title || undefined}>{label}</strong>
                  {meta ? <em>{meta}</em> : <em>Publication date unavailable</em>}
                </span>
                <span className="ugc-yt-meter" aria-hidden="true" title={`${formatNumber(value)} ${unit}`}>
                  <i className={value === max && max > 0 ? 'is-lead' : ''} style={{ width: `${width}%` }} />
                </span>
                <span className="ugc-yt-rank-value">{formatNumber(value)}<span className="ugc-sr"> {unit}</span></span>
              </>
            );
            return (
              <li key={item.contentId || `${item.platformContentId || 'video'}-${index}`}>
                {item.contentId ? <Link to={`/ugc/admin/content/${item.contentId}`} title={tip}>{body}</Link> : <div title={tip}>{body}</div>}
                <p className="ugc-orig-rank">
                  <OriginalLinkActions variant="text" permalink={item.permalink} platform={item.platform || 'youtube'} format={item.format || 'video'} />
                </p>
              </li>
            );
          })}
        </ol>
      ) : null}
      {!pending && top.excludedCount > 0 ? (
        <p className="ugc-yt-note">{formatNumber(top.excludedCount)} videos without a stored {unit} count are excluded from this ranking.</p>
      ) : null}
      {!pending && top.rankedCount > (top.items || []).length ? (
        <p className="ugc-yt-note">Showing {(top.items || []).length} of {formatNumber(top.rankedCount)} ranked videos in this analyzed sample.</p>
      ) : null}
    </Panel>
  );
}

function Characteristics({ report }) {
  const duration = report.performance?.durationSeconds;
  const presented = durationPresentation(duration?.average);
  const collected = report.accountOverview?.collected?.tracked;
  const withDuration = duration?.contributingCount;
  const formats = report.formats?.items || [];
  const populated = formats.filter((item) => item.count > 0);
  const single = formats.length === 1 ? formats[0] : null;
  const formatWithheld = Boolean(single && (withheld(single.likes) || withheld(single.views) || withheld(duration)));
  if (withheld(duration)) return null;
  const durationDetail = typeof withDuration === 'number' && typeof collected === 'number'
    ? `${formatNumber(withDuration)} of ${formatNumber(collected)} have a stored duration`
    : presented ? 'Stored duration only' : 'No stored duration in this sample';
  return (
    <Panel title="Video characteristics" detail="Duration and format within the collected sample.">
      {formatWithheld ? null : <div className="ugc-yt-facts">
        <article>
          <strong title={presented?.title || 'Average duration unavailable'}>{presented ? presented.text : 'Unavailable'}</strong>
          <span>Average duration</span>
          <em>{durationDetail}</em>
        </article>
        {single && !formatWithheld ? (
          <article aria-label={`${formatLabel(single.format)} format share`}>
            <strong>{shareText(single.percentage) || 'Unavailable'}</strong>
            <span>{formatLabel(single.format)} format</span>
            <em>{formatNumber(single.count)} collected</em>
          </article>
        ) : null}
      </div>}
      {formatWithheld ? <p className="ugc-yt-note is-first">{formatNumber(single.count)} collected {formatLabel(single.format).toLowerCase()}s. Duration and format averages are withheld until derived analytics are approved.</p> : null}
      {single && !formatWithheld ? (
        <p className="ugc-yt-format-line">
          <span>{single.likes?.average == null ? <Unavailable label="Average likes unavailable" /> : <><b>{formatNumber(single.likes.average)}</b> average likes</>}</span>
          <span>{single.views?.average == null ? <Unavailable label="Average views unavailable" /> : <><b>{formatNumber(single.views.average)}</b> average views</>}</span>
        </p>
      ) : null}
      {!single && populated.length > 1 ? (
        <>
          <div className="ugc-yt-seg" role="img" aria-label={populated.map((item) => `${formatLabel(item.format)} ${formatNumber(item.count)} ${shareText(item.percentage) || ''}`.trim()).join(', ')}>
            {populated.map((item, index) => (
              <span key={item.format} style={{ width: `${(item.count / populated.reduce((sum, row) => sum + row.count, 0)) * 100}%`, background: ['var(--ya-accent)', 'var(--ya-series-2)', 'var(--ya-series-3)', 'var(--ya-slate)'][index % 4] }} />
            ))}
          </div>
          <ul className="ugc-yt-legend">
            {populated.map((item, index) => (
              <li key={item.format}>
                <i style={{ background: ['var(--ya-accent)', 'var(--ya-series-2)', 'var(--ya-series-3)', 'var(--ya-slate)'][index % 4] }} />
                <span>{formatLabel(item.format)}</span>
                <b>{formatNumber(item.count)} · {shareText(item.percentage) || 'Share unavailable'}</b>
              </li>
            ))}
          </ul>
        </>
      ) : null}
      {!single && populated.length === 0 ? <p className="ugc-empty">No collected videos in this sample.</p> : null}
      <p className="ugc-yt-note">Shorts classification unavailable. Duration alone is not used to classify Shorts.</p>
    </Panel>
  );
}

function Publishing({ report, timezone }) {
  const posting = report.posting || {};
  const weekdays = posting.weekdayDistribution || [];
  const ordered = WEEKDAYS.map((name) => weekdays.find((row) => row.weekday === name) || (weekdays.length ? { weekday: name, count: 0 } : null)).filter(Boolean);
  const sourceHours = posting.hourDistribution || [];
  const hours = sourceHours.length ? fullHours(sourceHours) : [];
  const weekMax = ordered.reduce((peak, row) => Math.max(peak, Number(row.count) || 0), 0);
  const hourMax = hours.reduce((peak, row) => Math.max(peak, row.count || 0), 0);
  const zone = posting.timezone || timezone;
  if (withheld(posting) || posting.label === 'withheld') return null;
  const scope = posting.label === 'observed_sample'
    ? 'Publication behavior across the collected video sample.'
    : 'Collected publications match the provider-reported count.';
  const detail = `${scope} Latest publication: ${formatTimestamp(posting.latestPublishedAt, timezone)}. Times use ${zone}.`;
  const dated = (posting.countInRange || 0) > 0 || ordered.some((row) => row.count > 0);
  return (
    <Panel className="ugc-yt-section ugc-yt-activity" title="Publishing activity" detail={detail}>
      <div className="ugc-yt-publish">
        <section>
          <h3>Weekday</h3>
          {!dated ? <p className="ugc-empty">No observed publications in this sample.</p> : (
            <div className="ugc-yt-week" role="img" aria-label={ordered.map((row) => `${row.weekday} ${row.count}`).join(', ')}>
              {ordered.map((row) => (
                <div key={row.weekday} className="ugc-yt-week-col" title={`${row.weekday}: ${row.count}`}>
                  <div className="ugc-yt-plot">
                    {row.count > 0 ? <i className={row.count === weekMax ? 'is-peak' : ''} style={{ '--h': `${Math.round((row.count / weekMax) * 52)}px` }} /> : null}
                  </div>
                  <em>{row.weekday}</em>
                  <strong>{row.count}</strong>
                </div>
              ))}
            </div>
          )}
        </section>
        <section>
          <h3>Publication hour</h3>
          {hours.length === 0 ? <p className="ugc-empty">No observed publications in this sample.</p> : (
            <>
              <div className="ugc-yt-hours" role="img" aria-label="Publication hour">
                {hours.map((row) => {
                  const label = `${String(row.hour).padStart(2, '0')}:00`;
                  return <span key={row.hour} title={`${label} · ${row.count}`} style={{ '--tone': hourTone(row.count, hourMax) }} />;
                })}
              </div>
              <div className="ugc-yt-hour-scale" aria-hidden="true">
                <span>00:00</span>
                <span>06:00</span>
                <span>12:00</span>
                <span>18:00</span>
              </div>
              <p className="ugc-yt-hour-caption">Each cell is one hour. Equal counts use the same color.</p>
              <ul className="ugc-sr">
                {hours.map((row) => <li key={row.hour}>{String(row.hour).padStart(2, '0')}:00, {row.count}</li>)}
              </ul>
            </>
          )}
        </section>
      </div>
    </Panel>
  );
}

function Unavailable({ label }) {
  return <span title={label}>Unavailable<span className="ugc-sr"> {label}</span></span>;
}

function FormatTable({ report }) {
  const items = report.formats?.items || [];
  if (items.length < 2 || items.some((item) => withheld(item.likes) || withheld(item.views))) return null;
  return (
    <Panel className="ugc-yt-section" title="Format performance" detail="Averages use stored observations for that format. A missing average is not zero.">
      {items.length === 0 ? <p className="ugc-empty">No format observations in this sample.</p> : (
        <div className="ugc-yt-table-wrap">
          <table className="ugc-yt-table">
            <caption className="ugc-sr">Content format performance</caption>
            <thead>
              <tr>
                <th scope="col">Format</th>
                <th scope="col">Collected count</th>
                <th scope="col">Share</th>
                <th scope="col">Average likes</th>
                <th scope="col">Average views</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => {
                const share = shareText(item.percentage);
                return (
                  <tr key={item.format}>
                    <th scope="row">
                      <span className="ugc-yt-format">
                        {item.format === 'video' ? <LuVideo size={15} aria-hidden="true" /> : null}
                        {formatLabel(item.format)}
                      </span>
                    </th>
                    <td>{formatNumber(item.count)}</td>
                    <td>
                      <span className="ugc-yt-share">
                        <i style={{ '--share': `${Math.max(0, Math.min(100, item.percentage || 0))}%` }} />
                        {share || <Unavailable label="Share unavailable" />}
                      </span>
                    </td>
                    <td>{item.likes?.average == null ? <Unavailable label="No usable like observations for this format" /> : formatNumber(item.likes.average)}</td>
                    <td>{item.views?.average == null ? <Unavailable label="No usable view observations for this format" /> : formatNumber(item.views.average)}</td>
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

function Methodology({ report, timezone }) {
  const quality = report.dataQuality || {};
  const views = quality.metrics?.views;
  const collected = report.accountOverview?.collected;
  const view = report.engagement?.viewBased;
  const subscriber = report.engagement?.subscriberBased;
  const formulas = report.engagement?.formulas || {};
  const zone = report.posting?.timezone || timezone;
  const parts = [];
  if (typeof collected?.tracked === 'number') parts.push(`${formatNumber(collected.tracked)} collected videos`);
  if (views) parts.push(`Views available for ${availableCount(views)} of ${coverageCount(views)}`);
  if (!withheld(report.growth) && !withheld(report.growth?.account?.subscribers) && (report.growth?.account?.subscribers?.observations ?? 0) < 2) parts.push('Limited subscriber history');
  return (
    <section className="ugc-yt-method">
      {parts.length ? <p className="ugc-yt-method-lead">{parts.join(' · ')}</p> : null}
      <details id="yt-methodology">
        <summary><LuInfo size={16} aria-hidden="true" /> Data coverage & methodology</summary>
        <div className="ugc-yt-method-grid">
          <article>
            <h3>Lifetime statistics and the collected sample</h3>
            <p>Subscribers, lifetime channel views, and provider-reported videos are lifetime totals from the provider. They are not calculated from the collected videos.</p>
            <p>Observed views, likes, and comments describe the collected sample only. Lifetime channel views and observed video views are different metrics. The sample scope is stated with the channel audience.</p>
          </article>
          <article>
            <h3>Mean and cumulative engagement</h3>
            <p>The mean of individual rates gives every contributing video equal weight. The cumulative ratio divides one summed numerator by one denominator. These are different measurements.</p>
            <p>View-based mean: {rateValue(view)}. {formulas.viewBased || 'View-based rate: (likes + comments) / views × 100.'}</p>
            <p>Cumulative view-based ratio: {ratioText(view?.aggregateRatio)}.</p>
            <p>Subscriber-based mean: {rateValue(subscriber)}. {formulas.subscriberBased || 'Subscriber-based rate: (likes + comments) / subscribers × 100.'} Each contributing video is weighted equally against the subscriber total.</p>
            <p>Cumulative subscriber-based ratio: {ratioText(subscriber?.aggregateRatio)}.</p>
            <p>{formulas.rates || 'A cumulative ratio is not a replacement for the mean rate.'} {formulas.missingValues || 'Missing likes, comments, and views are excluded. They are not treated as zero.'}</p>
          </article>
          <article>
            <h3>Coverage, time, and history</h3>
            <p>Missing likes, comments, views, and durations are excluded from the calculations they belong to. They are not stored as zero.</p>
            {views ? null : <p>View coverage is unavailable.</p>}
            {report.engagement?.denominatorAlignment?.aligned === false ? <p>Engagement denominators use the account snapshot. Its time differs from the video observation, and that difference is noted beside observed video performance.</p> : null}
            {report.engagement?.denominatorAlignment?.aligned === true ? <p>The account snapshot and the video observations share one timestamp.</p> : null}
            <p>Subscriber history needs more than one stored account observation. Growth is not estimated, and missing observations are not filled in.</p>
            <p>Publication hours use {zone}. Timestamps are stored in UTC and displayed in that timezone.</p>
            {quality.truncated ? <p>This sample is truncated at the most recently published collected videos.</p> : null}
            {quality.excludedWithoutObservation ? <p>Videos without an observation at the cutoff are excluded from totals.</p> : null}
          </article>
          <article>
            <h3>Format, classification, and ownership</h3>
            <p>Content format describes the stored format, such as video. It is not a genre. YouTube media is not sent to a model.</p>
            <p>{report.genres?.availability === 'present' ? `Stored dominant genre ${report.genres.dominant?.genre || 'unavailable'}. Classified ${report.genres.sample?.classified ?? 0} of ${report.genres.sample?.content ?? 0}.` : 'Stored genre classification is unavailable for this channel. No genre has been assigned.'}</p>
            <p>Shorts classification is unavailable. Duration, title text, and video id are not used to classify Shorts.</p>
            <p>
              {collected ? `${formatNumber(collected.owned)} owned and ${formatNumber(collected.collaboratorAssociated)} collaborator-associated in this sample. ` : ''}
              {quality.ownershipLimitation || 'A different owner id is evidence of an ownership difference. It is not proof of an official collaboration.'}
            </p>
            <p>Ranking compares stored likes, views, or comments inside the analyzed sample. It is not an overall performance score.</p>
          </article>
        </div>
      </details>
    </section>
  );
}

function restrictions(report) {
  const performance = report?.performance || {};
  const engagement = report?.engagement || {};
  const items = [];
  if (withheld(performance.views) && withheld(performance.likes) && withheld(engagement.viewBased)) {
    items.push('Observed views, likes, and comments.');
  }
  if (withheld(engagement.viewBased) && withheld(engagement.subscriberBased)) {
    items.push('Engagement measurements.');
  }
  if (withheld(performance.topPerforming)) items.push('Video rankings.');
  const formats = report?.formats?.items || [];
  if (withheld(performance.durationSeconds) || formats.some((item) => withheld(item.likes) || withheld(item.views))) {
    items.push('Average duration and format analytics.');
  }
  if (withheld(report?.posting) || report?.posting?.label === 'withheld') items.push('Publishing weekday and hour distributions.');
  if (withheld(report?.growth) || withheld(report?.growth?.account?.subscribers)) items.push('Historical growth analytics.');
  return items;
}

function Availability({ items }) {
  if (!items.length) return null;
  return (
    <section className="ugc-yt-hold" aria-label="Analytics availability">
      <LuLock size={16} aria-hidden="true" />
      <div>
        <h2>Detailed analytics pending approval</h2>
        <p>Derived performance metrics are currently withheld.</p>
        <details>
          <summary>View analytics availability</summary>
          <ul>
            {items.map((item) => <li key={item}>{item}</li>)}
          </ul>
        </details>
      </div>
    </section>
  );
}

function Collection({ report, timezone }) {
  const collected = report.accountOverview?.collected?.tracked;
  const views = report.dataQuality?.metrics?.views;
  const published = stampParts(report.posting?.latestPublishedAt, timezone);
  const zone = report.posting?.timezone || timezone || 'Asia/Kolkata';
  return (
    <section className="ugc-yt-collect" aria-label="Collection details">
      <h2>Collection details</h2>
      <div>
        <article>
          <strong>{typeof collected === 'number' ? formatNumber(collected) : 'Unavailable'}</strong>
          <span>Collected videos</span>
        </article>
        <article>
          <strong>{views ? `${formatNumber(availableCount(views))} of ${formatNumber(coverageCount(views))}` : 'Unavailable'}</strong>
          <span>View coverage</span>
        </article>
        <article>
          <strong title={published?.full || 'No publication'}>{published ? published.compact : 'No publication'}</strong>
          <span>Last publication</span>
        </article>
        <article>
          <strong>{zone}</strong>
          <span>Timezone</span>
        </article>
      </div>
    </section>
  );
}

function State({ title, message, onRetry }) {
  return (
    <section className="ugc-panel ugc-yt-state" role={onRetry ? 'alert' : undefined}>
      <h2>{title}</h2>
      <p>{message}</p>
      {onRetry ? <button type="button" className="ugc-btn" onClick={onRetry}>Try again</button> : null}
    </section>
  );
}

function ReportBody({ report, row, rows, timezone, sort, scoped, onSelect, onSort }) {
  const limits = restrictions(report);
  const rank = !withheld(report.performance?.topPerforming);
  const traits = !withheld(report.performance?.durationSeconds);
  const rates = !(withheld(report.engagement?.viewBased) && withheld(report.engagement?.subscriberBased));
  return (
    <>
      <Profile row={row} report={report} timezone={timezone} rows={rows} onSelect={onSelect} scoped={scoped} />
      {limits.length ? <Availability items={limits} /> : null}
      {limits.length ? <Collection report={report} timezone={timezone} /> : null}
      <Performance report={report} />
      {rank || traits || rates ? (
        <div className="ugc-yt-split">
          {rank ? <RankedVideos report={report} timezone={timezone} sort={sort || 'likes'} onSort={onSort} /> : null}
          {traits || rates ? (
            <div className="ugc-yt-aside">
              {traits ? <Characteristics report={report} /> : null}
              {rates ? <Breakdown report={report} /> : null}
            </div>
          ) : null}
        </div>
      ) : null}
      <Publishing report={report} timezone={timezone} />
      <FormatTable report={report} />
      <Methodology report={report} timezone={timezone} />
    </>
  );
}

export default function YouTubeDashboard({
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
  scoped,
  onSelect,
  onSort,
  onPage,
  onRetry,
}) {
  const page = Number(directory?.page) || 1;
  const pageSize = Number(directory?.pageSize) || 10;
  const total = Number(directory?.total) || rows.length;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const accountId = report?.accountOverview?.account?.id || selected?.account?.accountId;
  return (
    <div className="ugc-stack ugc-yt">
      <header className="ugc-intro ugc-yt-head">
        <div className="ugc-yt-title">
          <span className="ugc-yt-mark" aria-hidden="true"><LuYoutube size={18} /></span>
          <div>
            <h1>YouTube</h1>
            <p>Channel statistics and collected video intelligence.</p>
          </div>
        </div>
        {accountId && !loading && !error ? (
          <Link className="ugc-btn" to={`/ugc/admin/accounts/${accountId}${search ? `?${search}` : ''}`}>
            Account analytics <LuArrowUpRight size={15} aria-hidden="true" />
          </Link>
        ) : null}
      </header>

      {loading ? (
        <div role="status" aria-label="Loading YouTube analytics">
          <div className="ugc-skel ugc-yt-skel is-profile" />
          <div className="ugc-skel ugc-yt-skel is-perf" />
        </div>
      ) : null}
      {!loading && error ? <State title="Unable to load YouTube analytics" message={error} onRetry={onRetry} /> : null}
      {!loading && !error && !selected ? <State title="No matching YouTube channels" message="No youtube accounts match this search." /> : null}
      {!loading && !error && selected ? (
        <>
          {total > pageSize ? (
            <nav className="ugc-pager" aria-label="YouTube channels">
              <p>{formatNumber(total)} channels</p>
              <div className="ugc-pager-controls">
                <button type="button" className="ugc-btn" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</button>
                <span>Page {page} of {pageCount}</span>
                <button type="button" className="ugc-btn" disabled={page >= pageCount} onClick={() => onPage(page + 1)}>Next</button>
              </div>
            </nav>
          ) : null}
          {!report && !reportError ? <div className="ugc-skel ugc-yt-skel is-profile" role="status" aria-label="Loading channel analytics" /> : null}
          {reportError ? (
            <>
              {rows.length > 1 ? <ChannelPicker rows={rows} selectedId={selected.account.accountId} onSelect={onSelect} /> : null}
              <State title="Unable to load this channel" message={reportError} onRetry={onRetry} />
            </>
          ) : null}
          {report ? (
            <ReportBody report={report} row={selected} rows={rows} timezone={timezone} sort={sort} scoped={scoped} onSelect={onSelect} onSort={onSort} />
          ) : null}
        </>
      ) : null}
    </div>
  );
}
