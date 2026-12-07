import { useState } from 'react';
import {
  LuArrowUpRight,
  LuClapperboard,
  LuGalleryHorizontal,
  LuImage,
  LuVideo,
} from 'react-icons/lu';
import { availableCount, coverageCount, formatCompactNumber, formatNumber, formatPercent, metricText, textValue } from '../format';
import { resolveThumbnail } from '../../originalLink.js';
import { FALLBACK_GENRES, genreName, shortDate } from '../genre/constants';

const GENRE_TAXONOMY = FALLBACK_GENRES.map(([id, name]) => ({ id, name }));
const FORMAT_COLORS = ['#7456B8', '#B3A4D5', '#27272A', '#A1A1AA'];

function formatLabel(format) {
  const label = String(format || '').replace(/[_-]+/g, ' ').trim();
  if (!label || label === 'unknown') return 'Unknown format';
  return label.charAt(0).toUpperCase() + label.slice(1);
}

function pluralFormat(format, count) {
  const base = formatLabel(format).toLowerCase();
  if (count === 1) return base;
  return base.endsWith('s') ? base : `${base}s`;
}

function postTitle(item) {
  const classification = item.classification?.availability === 'present' ? item.classification : null;
  const classified = classification?.contentTitle ? String(classification.contentTitle).trim() : '';
  if (classified) return classified;
  const stored = textValue(item.title);
  if (stored && !/^[a-f0-9]{24}$/i.test(stored)) return stored;
  const caption = textValue(item.caption).replace(/\s+/g, ' ').trim();
  if (caption) return caption.length > 76 ? `${caption.slice(0, 73).trim()}…` : caption;
  const fmt = item.format && item.format !== 'unknown' ? formatLabel(item.format) : '';
  const when = item.publishedAt ? shortDate(item.publishedAt) : '';
  return [fmt, when].filter(Boolean).join(' · ') || 'Untitled content';
}

function FormatIcon({ format }) {
  const props = { size: 14, 'aria-hidden': true };
  if (format === 'carousel') return <LuGalleryHorizontal {...props} />;
  if (format === 'reel') return <LuClapperboard {...props} />;
  if (format === 'video') return <LuVideo {...props} />;
  return <LuImage {...props} />;
}

function hasCoverageSchema(cov) {
  return Boolean(cov && ('present' in cov || 'zero' in cov || 'missing' in cov || 'hidden' in cov || 'unsupported' in cov));
}

function observedMetric(metricObj, coverageObj) {
  const schemaOk = hasCoverageSchema(coverageObj);
  const hasCoverageZero = schemaOk && availableCount(coverageObj) === 0;
  const hasContribZero = metricObj?.contributingCount === 0;
  if (!metricObj || hasContribZero || hasCoverageZero || metricObj.sum == null) {
    return { present: false, value: '—' };
  }
  return {
    present: true,
    value: formatNumber(metricObj.sum),
    average: metricObj.average != null ? formatNumber(metricObj.average) : null,
    count: metricObj.contributingCount,
  };
}

function rateSummary(rate) {
  const mean = rate?.meanOfIndividualRates;
  if (mean?.status === 'present' && typeof mean.value === 'number') {
    return { present: true, value: formatPercent(mean.value), detail: 'Mean of individual rates' };
  }
  if (rate?.status === 'restricted' || mean?.status === 'restricted') {
    return { present: false, value: 'Restricted', detail: 'Restricted by platform policy' };
  }
  return { present: false, value: 'Unavailable', detail: 'Mean of individual rates unavailable' };
}

function PerformanceOverviewPanel({ report }) {
  const performance = report.performance || {};
  const coverageMetrics = report.dataQuality?.metrics || {};
  const youtube = report.accountOverview?.account?.platform === 'youtube';
  const tracked = report.accountOverview?.collected?.tracked ?? 0;

  const views = observedMetric(performance.views, coverageMetrics.views);
  const likes = observedMetric(performance.likes, coverageMetrics.likes);
  const comments = observedMetric(performance.comments, coverageMetrics.comments);

  const viewsCov = hasCoverageSchema(coverageMetrics.views) ? coverageMetrics.views : null;
  const viewsAvail = viewsCov ? availableCount(viewsCov) : (performance.views?.contributingCount ?? 0);
  const viewsTotal = viewsCov ? coverageCount(viewsCov) : tracked;
  const viewsPct = viewsTotal > 0 ? Math.min(100, Math.round((viewsAvail / viewsTotal) * 100)) : 0;

  const primaryEng = rateSummary(youtube ? report.engagement?.subscriberBased : report.engagement?.followerBased);
  const viewEng = rateSummary(report.engagement?.viewBased);
  const primaryEngLabel = youtube ? 'Subscriber-based engagement' : 'Follower-based engagement';

  return (
    <section className="ugc-p3-card ugc-p3-perf" aria-label="Performance overview summary">
      <div className="ugc-p3-card-top">
        <div>
          <span className="ugc-p3-eyebrow">Observed views</span>
          <div className="ugc-p3-focal-row">
            <strong className={`ugc-p3-focal${views.present ? '' : ' is-missing'}`}>{views.value}</strong>
            {views.average ? (
              <span className="ugc-p3-focal-avg">Avg {views.average} / post</span>
            ) : null}
          </div>
        </div>
      </div>

      <div className="ugc-p3-cov-block">
        <div className="ugc-p3-bar-track" aria-hidden="true">
          <div className="ugc-p3-bar-fill" style={{ width: `${viewsPct}%` }} />
        </div>
        <p className="ugc-p3-cov-caption">
          {viewsCov
            ? `Views available for ${formatNumber(viewsAvail)} of ${formatNumber(viewsTotal)} collected items.`
            : (viewsTotal > 0
              ? `Views available for ${formatNumber(viewsAvail)} of ${formatNumber(viewsTotal)} collected items.`
              : 'View coverage is not available for this sample.')}
        </p>
      </div>

      <dl className="ugc-p3-stat-grid">
        <div>
          <dt>Observed comments</dt>
          <dd className={comments.present ? '' : 'is-missing'}>{comments.value}</dd>
          <span>{comments.present && comments.average ? `Average ${comments.average} per item` : 'Comments missing for sample'}</span>
        </div>
        <div>
          <dt>Observed likes</dt>
          <dd className={likes.present ? '' : 'is-missing'}>{likes.value}</dd>
          <span>{likes.present && likes.average ? `Average ${likes.average} per item` : 'Likes observations missing'}</span>
        </div>
        <div>
          <dt>{primaryEngLabel}</dt>
          <dd className={primaryEng.present ? '' : 'is-unavailable'}>{primaryEng.value}</dd>
          <span>{primaryEng.detail}</span>
        </div>
        <div>
          <dt>View-based engagement</dt>
          <dd className={viewEng.present ? '' : 'is-unavailable'}>{viewEng.value}</dd>
          <span>{viewEng.detail}</span>
        </div>
      </dl>

      {report.engagement?.denominatorAlignment?.aligned === false ? (
        <p className="ugc-p3-inline-note">Account observation time does not match the content observation time.</p>
      ) : null}
    </section>
  );
}

function ContentMixPanel({ report }) {
  const items = report.formats?.items || [];
  const visible = items
    .filter((item) => item.count > 0)
    .slice()
    .sort((a, b) => (b.count || 0) - (a.count || 0));
  const total = visible.reduce((sum, item) => sum + item.count, 0);

  return (
    <section className="ugc-p3-card ugc-p3-mix" aria-label="Content mix">
      <div className="ugc-p3-panel-head">
        <div>
          <h3>Content mix</h3>
          <p>{formatNumber(report.accountOverview?.collected?.tracked ?? 0)} collected items</p>
        </div>
        <span className="ugc-p3-meta-pill">By format</span>
      </div>

      {total === 0 ? (
        <p className="ugc-p3-empty-copy">No collected content in this sample.</p>
      ) : (
        <>
          <div className="ugc-p3-mix-figures">
            {visible.slice(0, 4).map((item, idx) => {
              const pct = item.percentage != null ? item.percentage : ((item.count / total) * 100);
              return (
                <div key={item.format} className="ugc-p3-mix-stat">
                  <span className="ugc-p3-mix-pct">{Number.isInteger(pct) ? `${pct}%` : formatPercent(pct)}</span>
                  <span className="ugc-p3-mix-label">
                    <i style={{ background: FORMAT_COLORS[idx % FORMAT_COLORS.length] }} aria-hidden="true" />
                    {formatLabel(item.format)}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="ugc-p3-seg-bar" role="img" aria-label="Collected format distribution">
            {visible.map((item, idx) => {
              const widthPct = (item.count / total) * 100;
              return (
                <span
                  key={item.format}
                  style={{
                    width: `${widthPct}%`,
                    background: FORMAT_COLORS[idx % FORMAT_COLORS.length],
                  }}
                  title={`${formatLabel(item.format)}: ${item.count}`}
                />
              );
            })}
          </div>

          <ul className="ugc-p3-mix-counts">
            {visible.map((item, idx) => (
              <li key={item.format}>
                <i style={{ background: FORMAT_COLORS[idx % FORMAT_COLORS.length] }} aria-hidden="true" />
                <span>{formatNumber(item.count)} {pluralFormat(item.format, item.count)}</span>
              </li>
            ))}
          </ul>
        </>
      )}

      <p className="ugc-p3-card-foot">Format describes media type, not genre.</p>
    </section>
  );
}

function GenreIntelligencePanel({ genres, onOpenGenres }) {
  if (!genres) {
    return (
      <section className="ugc-p3-card ugc-p3-genre" aria-label="Genre coverage">
        <div className="ugc-p3-panel-head">
          <div>
            <h3>Genre intelligence</h3>
            <p>Stored category classifications</p>
          </div>
          <button type="button" className="ugc-p3-link-btn" onClick={onOpenGenres}>
            View detailed genre intelligence <LuArrowUpRight size={13} aria-hidden="true" />
          </button>
        </div>
        <p className="ugc-p3-empty-copy">Genre classification is not in this response. No genre was assigned.</p>
      </section>
    );
  }

  if (genres.availability !== 'present') {
    return (
      <section className="ugc-p3-card ugc-p3-genre" aria-label="Genre coverage">
        <div className="ugc-p3-panel-head">
          <div>
            <h3>Genre intelligence</h3>
            <p>{genres.sampleNote || 'Collected content is a sample, not the whole library.'}</p>
          </div>
          <button type="button" className="ugc-p3-link-btn" onClick={onOpenGenres}>
            View detailed genre intelligence <LuArrowUpRight size={13} aria-hidden="true" />
          </button>
        </div>
        <p className="ugc-p3-empty-copy">
          No stored genre classification is available ({genres.reason || 'no_stored_classification'}). No genre was invented for this account.
        </p>
      </section>
    );
  }

  const sample = genres.sample || {};
  const classified = Number(sample.classified) || 0;
  const eligible = Number(sample.content) || 0;
  const queued = Number(sample.queued ?? sample.pending) || 0;
  const reviewRequired = Number(sample.reviewRequired) || 0;
  const unclassified = Number(sample.unclassified) || 0;
  const failed = Number(sample.failed) || 0;

  const coveragePct = eligible > 0 ? Math.min(100, (classified / eligible) * 100) : 0;
  const ringR = 28;
  const ringC = 2 * Math.PI * ringR;
  const ringOffset = ringC * (1 - coveragePct / 100);

  const distribution = (genres.distribution || [])
    .filter((row) => (row.count || 0) > 0)
    .slice()
    .sort((a, b) => (b.count || 0) - (a.count || 0));
  const distTotal = distribution.reduce((sum, row) => sum + (row.count || 0), 0);

  const intel = genres.contentIntelligence;
  const limitedSample = intel?.nicheClaimAllowed === false || genres.dominant?.status === 'insufficient_sample';

  return (
    <section className="ugc-p3-card ugc-p3-genre" aria-label="Genre coverage">
      <div className="ugc-p3-panel-head">
        <div>
          <h3>Genre intelligence</h3>
          <p>{genres.sampleNote || 'Collected content is a sample, not the whole library.'}</p>
        </div>
      </div>

      {/* A. Classification Coverage + Ring */}
      <div className="ugc-p3-genre-hero">
        <div className="ugc-p3-genre-cov-copy">
          <span className="ugc-p3-eyebrow">GENRE COVERAGE</span>
          <strong>{eligible > 0 ? formatPercent(coveragePct) : '—'}</strong>
          <span>{formatNumber(classified)} of {formatNumber(eligible)} posts classified</span>
        </div>
        <div className="ugc-p3-ring-wrap" role="img" aria-label={`${classified} of ${eligible} classified`}>
          <svg width="72" height="72" viewBox="0 0 72 72">
            <circle className="ugc-p3-ring-track" cx="36" cy="36" r={ringR} strokeWidth="6" fill="none" />
            {eligible > 0 && classified > 0 ? (
              <circle
                className="ugc-p3-ring-fill"
                cx="36"
                cy="36"
                r={ringR}
                strokeWidth="6"
                fill="none"
                strokeDasharray={ringC}
                strokeDashoffset={ringOffset}
                strokeLinecap="round"
                transform="rotate(-90 36 36)"
              />
            ) : null}
          </svg>
          <div className="ugc-p3-ring-center">
            <b>{classified}/{eligible}</b>
            <em>Classified</em>
          </div>
        </div>
      </div>

      {/* B. Operational classification counts */}
      <dl className="ugc-p3-genre-ops">
        <div>
          <dd>{String(queued).padStart(2, '0')}</dd>
          <dt>Queued</dt>
        </div>
        <div>
          <dd>{String(reviewRequired).padStart(2, '0')}</dd>
          <dt>Needs review</dt>
        </div>
        <div>
          <dd>{String(unclassified).padStart(2, '0')}</dd>
          <dt>Unclassified</dt>
        </div>
        {failed > 0 ? (
          <div>
            <dd>{String(failed).padStart(2, '0')}</dd>
            <dt>Failed</dt>
          </div>
        ) : null}
      </dl>

      {/* C. Genre distribution */}
      {distribution.length > 0 ? (
        <div className="ugc-p3-genre-dist">
          <div className="ugc-p3-subhead">
            <span>Genre distribution</span>
            <em>Share of classified sample</em>
          </div>
          <ul>
            {distribution.slice(0, 5).map((row, idx) => {
              const label = row.name || genreName(GENRE_TAXONOMY, row.genre) || row.genre;
              const pct = distTotal > 0 ? (row.count / distTotal) * 100 : 0;
              return (
                <li key={row.genre}>
                  <div className="ugc-p3-dist-meta">
                    <strong>{label}</strong>
                    <span>{formatNumber(row.count)} {row.count === 1 ? 'post' : 'posts'} · {formatPercent(pct)}</span>
                  </div>
                  <div className="ugc-p3-bar-track is-sm" aria-hidden="true">
                    <div
                      className={`ugc-p3-bar-fill${idx > 0 ? ' is-secondary' : ''}`}
                      style={{ width: `${Math.max(4, pct)}%` }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}

      {/* Sample quality limitation */}
      {limitedSample ? (
        <div className="ugc-p3-sample-note" role="status">
          <strong>Limited classified sample</strong>
          <p>{intel?.nicheNote || 'More classified content is required to establish a reliable creator niche.'}</p>
        </div>
      ) : null}

      {/* D. Additional intelligence disclosure + tab link */}
      <div className="ugc-p3-genre-foot">
        <details className="ugc-p3-details">
          <summary>Additional intelligence</summary>
          <div className="ugc-p3-details-body" aria-label="Content intelligence aggregates">
            <p>
              Dominant: <b>{genres.dominant?.genre ? (genreName(GENRE_TAXONOMY, genres.dominant.genre) || genres.dominant.genre) : 'Unavailable'}</b>
              {' '}({genres.dominant?.status || 'insufficient_sample'}).
            </p>
            {(genres.secondary || []).length ? (
              <p>Secondary genres: {genres.secondary.map((r) => genreName(GENRE_TAXONOMY, r.genre) || r.genre).join(', ')}.</p>
            ) : null}
            {intel ? (
              <>
                <p>Sample size: {formatNumber(intel.sampleSize ?? 0)}.</p>
                {(intel.topics || []).length ? <p>Topics: {intel.topics.map((r) => `${r.id} (${r.count})`).join(', ')}.</p> : null}
                {(intel.contentIntents || []).length ? <p>Intents: {intel.contentIntents.map((r) => `${r.id} (${r.count})`).join(', ')}.</p> : null}
                {(intel.contentFormats || []).length ? <p>Formats: {intel.contentFormats.map((r) => `${r.id} (${r.count})`).join(', ')}.</p> : null}
                {(intel.languages || []).length ? <p>Languages: {intel.languages.map((r) => `${r.id} (${r.count})`).join(', ')}.</p> : null}
              </>
            ) : null}
          </div>
        </details>
        <button type="button" className="ugc-p3-link-btn" onClick={onOpenGenres}>
          View detailed genre intelligence <LuArrowUpRight size={13} aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}

function RankedThumb({ item }) {
  const src = resolveThumbnail(item.thumbnail);
  const [broken, setBroken] = useState(false);
  if (!src || broken) {
    return (
      <span className="ugc-p3-rank-thumb is-empty" aria-hidden="true">
        <FormatIcon format={item.format} />
      </span>
    );
  }
  return <img className="ugc-p3-rank-thumb" src={src} alt="" onError={() => setBroken(true)} />;
}

function TopContentPanel({ report, timezone, onChange }) {
  const ranked = report.performance?.topPerforming;
  const activeSort = ranked?.sort || 'likes';
  const items = (ranked?.items || []).slice(0, 5);
  const tracked = report.accountOverview?.collected?.tracked ?? 0;
  const countLabel = Number.isInteger(tracked) ? `Explore all ${formatNumber(tracked)} posts` : 'Explore all collected content';
  const activeMetricName = activeSort.charAt(0).toUpperCase() + activeSort.slice(1);
  const alternateMetrics = ['likes', 'comments', 'views'].filter((m) => m !== activeSort);

  return (
    <section className="ugc-p3-card ugc-p3-top" aria-label="Top content">
      <div className="ugc-p3-panel-head">
        <div>
          <h2>Top content</h2>
          <p>
            Highest in this analyzed sample{Number.isInteger(ranked?.rankedCount) ? `, ${formatNumber(ranked.rankedCount)} ranked` : ''}. Not a lifetime ranking.
          </p>
        </div>
        <div className="ugc-p3-switch" role="group" aria-label="Ranking metric">
          {['likes', 'comments', 'views'].map((metric) => (
            <button
              key={metric}
              type="button"
              className={activeSort === metric ? 'is-selected' : ''}
              aria-pressed={activeSort === metric}
              onClick={() => onChange({ sort: metric })}
            >
              {metric.charAt(0).toUpperCase() + metric.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {items.length ? (
        <ol className="ugc-p3-rank-list">
          {items.map((item, idx) => {
            const metricObj = item[activeSort];
            const valText = metricObj?.availability === 'present'
              ? formatCompactNumber(metricObj.value)
              : metricText(metricObj);
            const title = postTitle(item);
            return (
              <li key={item.contentId || item.platformContentId || idx}>
                <button
                  type="button"
                  className="ugc-p3-rank-row"
                  onClick={() => onChange({ section: 'content' })}
                >
                  <span className="ugc-p3-rank-num">{String(idx + 1).padStart(2, '0')}</span>
                  <RankedThumb item={item} />
                  <span className="ugc-p3-rank-copy">
                    <strong title={title}>{title}</strong>
                    <span>
                      {[
                        item.format && item.format !== 'unknown' ? formatLabel(item.format) : '',
                        item.publishedAt ? `Published ${shortDate(item.publishedAt, timezone)}` : '',
                      ].filter(Boolean).join(' · ') || 'Collected post'}
                    </span>
                  </span>
                  <span className="ugc-p3-rank-val">
                    <b>{valText}</b>
                    <em>{activeMetricName}</em>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      ) : (
        <div className="ugc-p3-empty-rank" role="status">
          {tracked === 0 ? (
            <>
              <strong>No collected content</strong>
              <p>No collected posts match these filters.</p>
            </>
          ) : (
            <>
              <strong>{activeMetricName} ranking unavailable</strong>
              <p>{activeMetricName} observations are missing for this sample. Try {alternateMetrics.map((m) => m.charAt(0).toUpperCase() + m.slice(1)).join(' or ')}.</p>
              <div className="ugc-p3-empty-actions">
                {alternateMetrics.map((metric) => (
                  <button
                    key={metric}
                    type="button"
                    className="ugc-p3-control-btn is-sm"
                    onClick={() => onChange({ sort: metric })}
                  >
                    Switch to {metric.charAt(0).toUpperCase() + metric.slice(1)}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      <div className="ugc-p3-card-link-row">
        <button type="button" className="ugc-p3-link-btn" onClick={() => onChange({ section: 'content' })}>
          {countLabel} <LuArrowUpRight size={13} aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}

function AudienceHistoryCard({ report, onChange }) {
  const youtube = report.accountOverview?.account?.platform === 'youtube';
  const series = (youtube ? report.growth?.account?.subscribers?.series : report.growth?.account?.followers?.series) || [];
  const usable = series.filter((point) => Number.isFinite(Number(point.value)));
  const observations = (youtube ? report.growth?.account?.subscribers?.observations : report.growth?.account?.followers?.observations) ?? usable.length;
  const audience = youtube
    ? metricText(report.accountOverview?.providerReported?.subscribers)
    : metricText(report.accountOverview?.providerReported?.followers);
  const audienceLabel = youtube ? 'Latest subscribers' : 'Latest followers';

  const renderSparkline = () => {
    const values = usable.map((p) => Number(p.value));
    const min = Math.min(...values);
    const max = Math.max(...values);
    const w = 360;
    const h = 68;
    const coords = values.map((val, idx) => {
      const x = values.length === 1 ? w / 2 : (idx / (values.length - 1)) * w;
      const y = max === min ? h / 2 : h - 10 - ((val - min) / (max - min)) * (h - 20);
      return `${x},${y}`;
    }).join(' ');
    const areaCoords = `0,${h} ${coords} ${w},${h}`;
    return (
      <svg className="ugc-p3-spark" viewBox={`0 0 ${w} ${h}`} role="img" aria-label="Audience growth series">
        <polygon points={areaCoords} className="ugc-p3-spark-area" />
        <polyline points={coords} className="ugc-p3-spark-line" />
      </svg>
    );
  };

  return (
    <section className="ugc-p3-card ugc-p3-audience" aria-label="Audience growth">
      <div className="ugc-p3-panel-head">
        <h3>Audience growth</h3>
        <span className="ugc-p3-meta-pill">
          {formatNumber(observations)} {observations === 1 ? 'observation' : 'observations'}
        </span>
      </div>

      {observations < 2 || usable.length < 2 ? (
        <div className="ugc-p3-aud-single">
          <div className="ugc-p3-aud-val">
            <strong className="ugc-p3-aud-num">{`${audience} ${youtube ? 'subscribers' : 'followers'}`}</strong>
            <span className="ugc-p3-aud-unit">{audienceLabel}</span>
          </div>
          <p>Growth requires additional stored observations.</p>
        </div>
      ) : (
        <div className="ugc-p3-aud-multi">
          <div className="ugc-p3-aud-head">
            <strong className="ugc-p3-aud-num">{`${audience} ${youtube ? 'subscribers' : 'followers'}`}</strong>
            <span className="ugc-p3-aud-unit">{audienceLabel} · {formatNumber(usable[0].value)} → {formatNumber(usable[usable.length - 1].value)}</span>
          </div>
          {renderSparkline()}
        </div>
      )}

      <div className="ugc-p3-card-link-row">
        <button type="button" className="ugc-p3-link-btn" onClick={() => onChange({ section: 'growth' })}>
          View audience history <LuArrowUpRight size={13} aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}

export default function ProfileOverviewGrid({ report, timezone, onChange, coverageNode }) {
  return (
    <div className="ugc-p3-overview">
      <div className="ugc-p3-bento">
        <div className="ugc-p3-col-7">
          <PerformanceOverviewPanel report={report} />
        </div>
        <div className="ugc-p3-col-5">
          <ContentMixPanel report={report} />
        </div>
        <div className="ugc-p3-col-6">
          <GenreIntelligencePanel
            genres={report.genres}
            onOpenGenres={() => onChange({ section: 'genres' })}
          />
        </div>
        <div className="ugc-p3-col-6 ugc-p3-secondary-col">
          <TopContentPanel report={report} timezone={timezone} onChange={onChange} />
          <AudienceHistoryCard report={report} onChange={onChange} />
        </div>
      </div>
      {coverageNode}
    </div>
  );
}
