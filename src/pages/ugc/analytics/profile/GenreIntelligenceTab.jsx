import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { LuArrowUpRight } from 'react-icons/lu';
import { formatNumber } from '../format';
import { FALLBACK_GENRES, genreName } from '../genre/constants';
import './genreIntelligence.css';

const GENRE_TAXONOMY = FALLBACK_GENRES.map(([id, name]) => ({ id, name }));
const INITIAL_GENRE_ROWS = 5;

// Restrained editorial tints. The first three match the profile palette, and
// every later tint stays inside the same desaturated violet family.
const GENRE_COLORS = [
  'var(--g-color-1)',
  'var(--g-color-2)',
  'var(--g-color-3)',
  'var(--g-color-4)',
  'var(--g-color-5)',
  'var(--g-color-6)',
  'var(--g-color-7)',
  'var(--g-color-8)',
];
const OTHER_COLOR = 'var(--g-color-other)';

const METRICS = [
  { id: 'views', label: 'Views', field: 'views', average: false, unit: 'view' },
  { id: 'avgViews', label: 'Avg. views', field: 'views', average: true, unit: 'view' },
  { id: 'likes', label: 'Likes', field: 'likes', average: false, unit: 'like' },
  { id: 'comments', label: 'Comments', field: 'comments', average: false, unit: 'comment' },
];

function genreLabel(row) {
  return row?.name || genreName(GENRE_TAXONOMY, row?.genre) || row?.genre || 'Unknown genre';
}

function wholePercent(count, total) {
  if (!total) return 0;
  return Math.round((count / total) * 100);
}

function postWord(count) {
  return count === 1 ? 'post' : 'posts';
}

function summaryValue(summary, average) {
  if (!summary) return null;
  const count = Number(summary.contributingCount) || 0;
  if (!count) return null;
  if (average) {
    return typeof summary.average === 'number' && Number.isFinite(summary.average) ? summary.average : null;
  }
  return typeof summary.sum === 'number' && Number.isFinite(summary.sum) ? summary.sum : null;
}

function metricShort(metricId) {
  return METRICS.find((entry) => entry.id === metricId)?.label || 'Views';
}

function metricObservationLabel(metricId, count) {
  const unit = METRICS.find((entry) => entry.id === metricId)?.unit || 'view';
  return `${count} ${postWord(count)} with ${unit} data`;
}

function PerformanceEmpty({ message }) {
  return (
    <div className="ugc-p3-gempty" role="status">
      <p>{message}</p>
    </div>
  );
}

function ChartTooltip({ genre, metric, value, posts, contributing, unavailable }) {
  const available = value != null;
  return (
    <span className="ugc-p3-gtooltip" role="tooltip">
      <strong>{genre}</strong>
      <span>{metricShort(metric)}: {available ? formatNumber(value) : unavailable}</span>
      <span>Posts: {formatNumber(posts)}</span>
      <span>{metricObservationLabel(metric, contributing || 0)}</span>
    </span>
  );
}

function GenrePerformanceChart({ rows, metric }) {
  const [hovered, setHovered] = useState(null);
  const [focused, setFocused] = useState(null);
  const definition = METRICS.find((entry) => entry.id === metric);
  const available = rows.filter((row) => row.value != null);
  if (!available.length) {
    const unsupported = rows.length > 0 && rows.every((row) => row.unavailable === 'Not supported');
    return <PerformanceEmpty message={unsupported
      ? `${definition.label} are unsupported for the selected content.`
      : 'Performance observations are not available for this selection.'} />;
  }

  const max = Math.max(...available.map((row) => row.value), 0);
  const horizontal = rows.length > 5 || rows.some((row) => row.label.length > 28);
  const active = rows.find((row) => row.id === (focused || hovered));
  const total = rows.reduce((sum, row) => sum + row.count, 0);
  const contributing = rows.reduce((sum, row) => sum + row.contributing, 0);

  return (
    <div className="ugc-p3-gchart">
      <div
        className={horizontal ? 'ugc-p3-ghorizontal' : 'ugc-p3-gplot'}
        role="group"
        aria-label={`Genre performance by ${definition.label.toLowerCase()}`}
      >
        {!horizontal && <div className="ugc-p3-ggrid" aria-hidden="true"><span /><span /><span /><span /></div>}
        {rows.map((row) => {
          const fraction = row.value != null && max > 0 ? (row.value / max) * 100 : 0;
          const displayedValue = row.value == null ? '—' : formatNumber(row.value);
          const style = {
            '--genre-bar-size': `${fraction}%`,
            '--genre-bar-color': row.color,
          };
          return (
            <div
              key={row.id}
              tabIndex={0}
              role="img"
              onKeyDown={(event) => {
                if (event.key === 'Escape') { setFocused(null); setHovered(null); }
              }}
              className={horizontal ? 'ugc-p3-ghrow' : 'ugc-p3-gcol'}
              style={style}
              onMouseEnter={() => setHovered(row.id)}
              onMouseLeave={() => setHovered(null)}
              onFocus={() => setFocused(row.id)}
              onBlur={() => setFocused(null)}
              aria-label={`${row.label}. ${definition.label}: ${row.value == null ? row.unavailable : displayedValue}. ${row.count} ${postWord(row.count)}. ${metricObservationLabel(metric, row.contributing)}.`}
            >
              {horizontal ? (
                <>
                  <span className="ugc-p3-ghlabel"><i aria-hidden="true" />{row.label}</span>
                  <span className="ugc-p3-ghtrack" aria-hidden="true"><span className="ugc-p3-ghfill" /></span>
                  <span className="ugc-p3-ghvalue">{displayedValue}</span>
                </>
              ) : (
                <>
                  <span className="ugc-p3-gcol-value">{displayedValue}</span>
                  <span className="ugc-p3-gcol-track" aria-hidden="true"><span className="ugc-p3-gcol-bar" /></span>
                </>
              )}
            </div>
          );
        })}
      </div>
      {!horizontal && (
        <div className="ugc-p3-gcolumn-labels" aria-hidden="true">
          {rows.map((row) => <span key={row.id}>{row.label}</span>)}
        </div>
      )}
      {active && <ChartTooltip genre={active.label} metric={metric} value={active.value} posts={active.count} contributing={active.contributing} unavailable={active.unavailable} />}
      {contributing < total && (
        <p className="ugc-p3-gmissing-note">
          {formatNumber(contributing)} of {formatNumber(total)} classified posts have {definition.unit} data.
        </p>
      )}
    </div>
  );
}

function GenrePortfolio({ distribution, classified, collected, showAll, onToggle }) {
  const visible = showAll ? distribution : distribution.slice(0, INITIAL_GENRE_ROWS);
  const hidden = distribution.length - visible.length;
  const otherCount = hidden > 0
    ? distribution.slice(INITIAL_GENRE_ROWS).reduce((sum, row) => sum + row.count, 0)
    : 0;

  return (
    <>
      {!distribution.length ? <PerformanceEmpty message="No genre classifications available yet." /> : (
        <div className="ugc-p3-gportfolio-bar" role="img" aria-label={`Content portfolio: ${distribution.map((row) => `${row.label}, ${row.count} ${postWord(row.count)}, ${wholePercent(row.count, classified)} percent`).join('. ')}`}>
          {visible.map((row) => {
            const pct = classified > 0 ? (row.count / classified) * 100 : 0;
            return (
              <span
                key={row.id}
                className={`ugc-p3-gsegment ugc-p3-gsegment-${row.colorSlot}`}
                style={{ width: `${pct}%`, background: row.color }}
                title={`${row.label}: ${row.count} ${postWord(row.count)} (${wholePercent(row.count, classified)}%)`}
              >
                {pct >= 12 ? `${wholePercent(row.count, classified)}%` : ''}
              </span>
            );
          })}
          {otherCount > 0 ? (
            <span
              className="ugc-p3-gsegment ugc-p3-gsegment-other"
              style={{ width: `${(otherCount / classified) * 100}%`, background: OTHER_COLOR }}
              title={`Other genres: ${otherCount} ${postWord(otherCount)} (${wholePercent(otherCount, classified)}%)`}
            >
              {(otherCount / classified) * 100 >= 12 ? `${wholePercent(otherCount, classified)}%` : ''}
            </span>
          ) : null}
        </div>
      )}
      {visible.length > 0 && <ul className="ugc-p3-grows">
        {visible.map((row) => (
          <li key={row.id} className="ugc-p3-grow">
            <i style={{ background: row.color }} aria-hidden="true" />
            <span className="ugc-p3-gname" title={row.label}>{row.label}</span>
            <span className="ugc-p3-gcount">{formatNumber(row.count)} {postWord(row.count)}</span>
            <span className="ugc-p3-gpct">{wholePercent(row.count, classified)}%</span>
          </li>
        ))}
      </ul>}

      {hidden > 0 ? (
        <button type="button" className="ugc-p3-gshowall" onClick={onToggle} aria-expanded={showAll}>
          Show all {distribution.length} genres
        </button>
      ) : distribution.length > INITIAL_GENRE_ROWS ? (
        <button type="button" className="ugc-p3-gshowall" onClick={onToggle} aria-expanded={showAll}>
          Show fewer genres
        </button>
      ) : null}

      {collected > classified ? (
        <p className="ugc-p3-gunclassified">
          {formatNumber(collected - classified)} {postWord(collected - classified)} {collected - classified === 1 ? 'remains' : 'remain'} unclassified.
        </p>
      ) : null}
    </>
  );
}

function SummarySkeleton() {
  return (
    <div className="ugc-p3-gtab" role="status" aria-label="Loading genre intelligence">
      <div className="ugc-p3-gkpi is-skeleton">
        {[0, 1, 2, 3].map((key) => <span key={key} className="ugc-p3-gskel" />)}
      </div>
      <div className="ugc-p3-genre-grid">
        <div className="ugc-p3-gpanel"><span className="ugc-p3-gskel is-tall" /></div>
        <div className="ugc-p3-gpanel"><span className="ugc-p3-gskel is-tall" /></div>
      </div>
    </div>
  );
}

function YouTubeCategories({ youtube, creatorId, filters }) {
  const libraryLink = (label) => {
    const params = new URLSearchParams({ platform: 'youtube', libraryView: 'table' });
    if (creatorId) params.set('creator', creatorId);
    if (label) params.set('officialCategory', label);
    for (const key of ['ownership', 'format', 'publishedFrom', 'publishedTo', 'observedAt', 'timezone']) {
      if (filters?.[key]) params.set(key, filters[key]);
    }
    return `/ugc/admin/content?${params}`;
  };
  // Largest first. Videos without a category stay at the end.
  const missing = (row) => row.label === 'Category unavailable';
  const rows = [...youtube.categories].sort((left, right) => missing(left) - missing(right)
    || right.count - left.count || left.label.localeCompare(right.label));
  const most = Math.max(1, ...rows.map((row) => row.count));
  return (
    <section className="ugc-p3-gpanel ugc-p3-gportfolio" aria-labelledby="ugc-genre-youtube-title">
      <div className="ugc-p3-gpanel-head">
        <div>
          <h3 id="ugc-genre-youtube-title">YouTube Categories</h3>
          <p>Official YouTube metadata</p>
        </div>
        {rows.length > 0 && <Link className="ugc-p3-greview" to={libraryLink('')}>
          View all {formatNumber(youtube.collected)} {youtube.collected === 1 ? 'video' : 'videos'} <LuArrowUpRight size={13} aria-hidden="true" />
        </Link>}
      </div>
      {!rows.length ? <PerformanceEmpty message="No YouTube videos collected for this selection." /> : (
        <ul className="ugc-p3-ybars">
          {rows.map((row) => (
            <li key={row.label} className={missing(row) ? 'is-missing' : undefined}>
              <Link to={libraryLink(row.label)}>{row.label}</Link>
              <span className="ugc-p3-ytrack" aria-hidden="true"><span style={{ width: `${(row.count / most) * 100}%` }} /></span>
              <span className="ugc-p3-gcount">{formatNumber(row.count)} {row.count === 1 ? 'video' : 'videos'}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

// Present only when YouTube categorization is approved. Shares arrive only when ratios are approved too.
function YouTubeAiGenres({ ai, collected }) {
  const waiting = collected - ai.classified;
  const rows = (list, label) => list.map((row, index) => (
    <li key={`${row.genre}:${row.subgenre || ''}`} className="ugc-p3-grow">
      <i style={{ background: GENRE_COLORS[index % GENRE_COLORS.length] }} aria-hidden="true" />
      <span className="ugc-p3-gname">{label(row)}</span>
      <span className="ugc-p3-gcount">{formatNumber(row.count)} {row.count === 1 ? 'video' : 'videos'}</span>
      {typeof row.percentage === 'number' ? <span className="ugc-p3-gpct">{Math.round(row.percentage)}%</span> : null}
    </li>
  ));
  return (
    <section className="ugc-p3-gpanel ugc-p3-gportfolio" aria-labelledby="ugc-genre-youtube-ai-title">
      <div className="ugc-p3-gpanel-head">
        <div>
          <h3 id="ugc-genre-youtube-ai-title">YouTube AI genres</h3>
          <p>GuideXpert AI classification, separate from YouTube’s own categories.</p>
        </div>
      </div>
      {!ai.distribution.length
        ? <PerformanceEmpty message="No YouTube videos classified yet." />
        : <ul className="ugc-p3-grows">{rows(ai.distribution, genreLabel)}</ul>}
      {ai.subgenres.length > 0 && (
        <>
          <h4>Subgenres</h4>
          <ul className="ugc-p3-grows">{rows(ai.subgenres, (row) => `${row.genreName} · ${row.subgenre}`)}</ul>
        </>
      )}
      {waiting > 0 ? <p className="ugc-p3-gunclassified">{formatNumber(waiting)} not classified yet.</p> : null}
      <Link className="ugc-p3-greview" to="/ugc/admin/genres/review">
        Open Human review <LuArrowUpRight size={13} aria-hidden="true" />
      </Link>
    </section>
  );
}

export default function GenreIntelligenceTab({ data, error, loading, creatorId, filters }) {
  const [metric, setMetric] = useState('views');
  const [showAll, setShowAll] = useState(false);

  const genres = data;
  const distribution = useMemo(() => {
    const rows = (genres?.distribution || [])
      .filter((row) => row && row.genre && row.genre !== 'unclassified' && Number(row.count) > 0)
      .slice()
      .sort((left, right) => (right.count || 0) - (left.count || 0) || genreLabel(left).localeCompare(genreLabel(right)));
    return rows.map((row, index) => ({
      id: row.genre,
      label: genreLabel(row),
      count: Number(row.count) || 0,
      color: GENRE_COLORS[index % GENRE_COLORS.length],
      colorSlot: (index % GENRE_COLORS.length) + 1,
    }));
  }, [genres]);

  const performanceByGenre = useMemo(
    () => new Map((genres?.performance || []).map((row) => [row.genre, row])),
    [genres],
  );
  const definition = METRICS.find((entry) => entry.id === metric);
  const performanceRows = distribution.map((row) => {
    const summary = performanceByGenre.get(row.id)?.[definition.field];
    return {
      ...row,
      value: summaryValue(summary, definition.average),
      contributing: summary?.contributingCount || 0,
      unavailable: summary?.coverage?.unsupported === row.count
        ? 'Not supported'
        : summary?.coverage?.hidden === row.count ? 'Hidden' : 'No observations',
    };
  });

  const collected = genres?.collected ?? 0;
  const classified = genres?.classified ?? 0;
  const activeGenres = distribution.length;
  const views = genres?.views;
  const viewValue = summaryValue(views, false);
  const viewContributing = views?.contributingCount || 0;
  const viewCoverage = viewValue == null
    ? 'No view observations'
    : viewContributing < collected
      ? `${formatNumber(viewContributing)} of ${formatNumber(collected)} posts`
      : 'Stored observations';

  const topCount = distribution[0]?.count;
  const topTie = Boolean(topCount) && distribution.filter((row) => row.count === topCount).length > 1;

  if (loading) return <SummarySkeleton />;
  if (error || !genres) return <p className="ugc-studio-warn" role="alert">{error || 'Genre intelligence could not be loaded.'}</p>;

  const youtubePanel = genres.youtube
    ? (
      <>
        <YouTubeCategories youtube={genres.youtube} creatorId={creatorId} filters={filters} />
        {genres.youtube.ai ? <YouTubeAiGenres ai={genres.youtube.ai} collected={genres.youtube.collected} /> : null}
      </>
    ) : null;
  // YouTube-only creators have no AI portfolio to describe.
  if (genres.aiScope === false) return <div className="ugc-p3-gtab">{youtubePanel}</div>;

  return (
    <div className="ugc-p3-gtab">
      {youtubePanel}
      {genres.youtube ? (
        <div className="ugc-p3-gsection">
          <h3>Instagram Genres</h3>
          <p>AI-classified content</p>
        </div>
      ) : null}
      <section className="ugc-p3-gkpi" aria-label="Genre intelligence summary">
        <div className="ugc-p3-gkpi-cell">
          <span className="ugc-p3-gkpi-label">Collected content</span>
          <strong className="ugc-p3-gkpi-value">{formatNumber(collected)}</strong>
          <span className="ugc-p3-gkpi-support">Stored posts</span>
        </div>
        <div className="ugc-p3-gkpi-cell">
          <span className="ugc-p3-gkpi-label">Classified posts</span>
          <strong className="ugc-p3-gkpi-value">{formatNumber(classified)}</strong>
          <span className="ugc-p3-gkpi-support">
            {collected > 0 ? `${formatNumber(classified)} of ${formatNumber(collected)} posts` : 'No collected posts'}
          </span>
        </div>
        <div className="ugc-p3-gkpi-cell">
          <span className="ugc-p3-gkpi-label">Active genres</span>
          <strong className="ugc-p3-gkpi-value">{formatNumber(activeGenres)}</strong>
          <span className="ugc-p3-gkpi-support">Primary genres</span>
        </div>
        <div className="ugc-p3-gkpi-cell">
          <span className="ugc-p3-gkpi-label">Observed views</span>
          <strong className={`ugc-p3-gkpi-value${viewValue == null ? ' is-missing' : ''}`}>
            {viewValue == null ? '—' : formatNumber(viewValue)}
          </strong>
          <span className="ugc-p3-gkpi-support">{viewCoverage}</span>
        </div>
      </section>

      <div className="ugc-p3-genre-grid">
        <section className="ugc-p3-gpanel ugc-p3-gportfolio" aria-labelledby="ugc-genre-portfolio-title">
          <div className="ugc-p3-gpanel-head">
            <div>
              <h3 id="ugc-genre-portfolio-title">Content portfolio</h3>
              <p>Distribution of classified content</p>
            </div>
          </div>
          <GenrePortfolio
            distribution={distribution}
            classified={classified}
            collected={collected}
            showAll={showAll}
            onToggle={() => setShowAll((value) => !value)}
          />
        </section>

        <section className="ugc-p3-gpanel ugc-p3-gperformance" aria-labelledby="ugc-genre-performance-title">
          <div className="ugc-p3-gpanel-head">
            <div>
              <h3 id="ugc-genre-performance-title">Genre performance</h3>
              <p>Observed performance by primary genre</p>
            </div>
            <div className="ugc-p3-gmetric" role="group" aria-label="Genre performance metric">
              {METRICS.map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  className={metric === entry.id ? 'is-selected' : ''}
                  aria-pressed={metric === entry.id}
                  onClick={() => setMetric(entry.id)}
                >
                  {entry.label}
                </button>
              ))}
            </div>
          </div>
          <GenrePerformanceChart rows={performanceRows} metric={metric} />
        </section>
      </div>

      <div className="ugc-p3-gfooter">
        <span className="ugc-p3-gfooter-note">Based on collected content, not complete account history.</span>
        <details className="ugc-p3-gmethod">
          <summary>Data coverage &amp; methodology</summary>
          <div className="ugc-p3-gmethod-body">
            <p>Counts describe collected posts that match the current filters. Missing observations are excluded, never counted as zero.</p>
            <p>Average views divide only by posts with valid view observations. Likes and comments follow the same missing-data rule.</p>
            <p>Views are stored content observations, not unique audience reach.</p>
            {classified < genres.minimumNicheSample ? (
              <p>At least {genres.minimumNicheSample} classified posts are needed to establish a creator niche.</p>
            ) : null}
            {topTie ? (
              <p>Multiple genres share the highest post count, so no single dominant genre is declared.</p>
            ) : null}
          </div>
        </details>
        <Link className="ugc-p3-greview" to="/ugc/admin/genres/review">
          Open Human review <LuArrowUpRight size={13} aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}
