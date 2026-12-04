import { Fragment } from 'react';
import { Link } from 'react-router-dom';
import { LuColumns3, LuX } from 'react-icons/lu';
import { GroupedBars, DistributionChart } from '../charts';
import YouTubePolicyNotice from '../YouTubePolicyNotice';
import { METRIC_GROUPS, MAX_SUBJECTS, MIN_COMPARE_SUBJECTS } from './constants';
import {
  columnsOf,
  formatShortDate,
  initials,
  intervalText,
  metricText,
  textValue,
} from './helpers';
import DataFilters from './DataFilters';
import OriginalLinkActions from '../../OriginalLink.jsx';

function isMuted(text) {
  return /Unavailable|Unsupported|Missing|Insufficient|Approval|Not combined|Not shown/i.test(String(text || ''));
}

export default function ComparisonMatrix({
  subjects,
  report,
  loading,
  error,
  timezone,
  search,
  onRemoveSubject,
  filtersOpen,
  onFiltersToggle,
  draft,
  setDraft,
  applied,
  onApplyFilters,
  onResetFilters,
  onClearFilterKey,
}) {
  const columns = columnsOf(report);
  const chartRows = columns.map((column) => ({
    label: column.name.split(' · ').slice(1).join(' ') || column.name,
    likes: column.account.metrics.likesTotal.value,
    comments: column.account.metrics.commentsTotal.value,
    views: column.account.metrics.viewsTotal.value,
  }));

  return (
    <section className="ugc-cmp-results" aria-label="Comparison workspace" id="cmp-panel-compare" role="tabpanel">
      <div className="ugc-cmp-panel-head">
        <div>
          <h2>Comparison workspace</h2>
          <p>Side-by-side stored metrics. Missing values stay distinct from zero.</p>
        </div>
        <div style={{ display: 'grid', justifyItems: 'end' }}>
          <DataFilters
            open={filtersOpen}
            onToggle={onFiltersToggle}
            draft={draft}
            setDraft={setDraft}
            applied={applied}
            onApply={onApplyFilters}
            onReset={onResetFilters}
            onClearKey={onClearFilterKey}
          />
        </div>
      </div>

      <YouTubePolicyNotice policy={report?.youtubePolicy} />

      {subjects.length === 0 ? (
        <div className="ugc-cmp-empty" role="status">
          <div className="ugc-cmp-empty-icon" aria-hidden="true">
            <LuColumns3 size={22} />
          </div>
          <strong>Build your comparison</strong>
          <p>Select at least two creators or accounts to compare their stored performance.</p>
          <span className="ugc-cmp-counter">0 of {MAX_SUBJECTS} selected</span>
        </div>
      ) : null}

      {subjects.length === 1 ? (
        <div className="ugc-cmp-empty" role="status">
          <div className="ugc-cmp-empty-icon" aria-hidden="true">
            <LuColumns3 size={22} />
          </div>
          <strong>One more subject required</strong>
          <p>Select at least one additional creator or account before a deterministic comparison is requested.</p>
          <span className="ugc-cmp-counter">1 of {MAX_SUBJECTS} selected</span>
        </div>
      ) : null}

      {subjects.length >= MIN_COMPARE_SUBJECTS && loading ? (
        <div className="ugc-cmp-skeleton" role="status">Loading comparison</div>
      ) : null}

      {error ? <div className="ugc-cmp-alert" role="alert">{error}</div> : null}

      {report && columns.length ? (
        <>
          <div className="ugc-cmp-subjects-bar" aria-label="Selected comparison subjects">
            {columns.map((column) => {
              const handle = textValue(column.account.handle);
              const identity = handle ? (handle.startsWith('@') ? handle : `@${handle}`) : column.account.id;
              const platform = column.platform === 'youtube' ? 'YouTube' : 'Instagram';
              return (
                <article key={column.key} className="ugc-cmp-subject-chip">
                  <span className="ugc-cmp-avatar">{initials(column.subjectName)}</span>
                  <div>
                    <strong>{column.subjectName}</strong>
                    <span>
                      {platform} · {identity} · {column.scope === 'creator' ? 'Creator scope' : 'Account scope'}
                      {' · '}
                      {formatShortDate(column.account.observedAt, timezone)}
                    </span>
                    <Link to={`/ugc/admin/creators/${column.creatorId}${search ? `?${search}` : ''}`}>Open creator</Link>
                  </div>
                  <button
                    type="button"
                    aria-label={`Remove ${column.name}`}
                    onClick={() => onRemoveSubject(column.subject)}
                  >
                    <LuX size={14} aria-hidden="true" />
                  </button>
                </article>
              );
            })}
          </div>

          <div className="ugc-cmp-matrix-wrap">
            <table className="ugc-cmp-matrix">
              <thead>
                <tr>
                  <th scope="col">Metric</th>
                  {columns.map((column) => (
                    <th scope="col" key={column.key}>{column.name}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {METRIC_GROUPS.map((group) => (
                  <Fragment key={group.id}>
                    <tr className="ugc-cmp-group-row">
                      <th scope="colgroup" colSpan={columns.length + 1}>{group.label}</th>
                    </tr>
                    {group.rows.map(([label, key, percent, kind]) => (
                      <tr key={key}>
                        <th scope="row">{label}</th>
                        {columns.map((column) => {
                          const metric = column.account.metrics[key];
                          const value = kind === 'interval' ? intervalText(metric) : metricText(metric, percent);
                          return (
                            <td key={column.key} className={isMuted(value) ? 'is-muted' : undefined}>
                              {value}
                              {metric?.contributingCount != null ? (
                                <small>{metric.contributingCount} contributing</small>
                              ) : null}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </Fragment>
                ))}

                <tr className="ugc-cmp-group-row">
                  <th scope="colgroup" colSpan={columns.length + 1}>Content intelligence</th>
                </tr>
                <tr>
                  <th scope="row">Genre evidence</th>
                  {columns.map((column) => {
                    const present = report.genres?.availability === 'present';
                    const distinct = (report.genres?.comparison?.distinctGenres || [])
                      .find((row) => row.subject === column.subject);
                    const text = present
                      ? ((distinct?.genres || []).join(', ') || 'None listed')
                      : 'Not shown';
                    return (
                      <td key={column.key} className={isMuted(text) ? 'is-muted' : undefined}>{text}</td>
                    );
                  })}
                </tr>
                <tr>
                  <th scope="row">Content formats</th>
                  {columns.map((column) => {
                    const text = (column.account.formats || []).length
                      ? column.account.formats.map((row) => `${row.format} ${row.count}`).join(', ')
                      : 'Unavailable';
                    return (
                      <td key={column.key} className={isMuted(text) ? 'is-muted' : undefined}>{text}</td>
                    );
                  })}
                </tr>

                <tr>
                  <th scope="row">Top post</th>
                  {columns.map((column) => {
                    const top = column.account.topContent;
                    return (
                      <td key={column.key} className={top ? undefined : 'is-muted'}>
                        {top
                          ? <OriginalLinkActions variant="text" permalink={top.permalink} platform={top.platform || column.account.platform} format={top.format} />
                          : 'Unavailable'}
                      </td>
                    );
                  })}
                </tr>

                <tr className="ugc-cmp-group-row">
                  <th scope="colgroup" colSpan={columns.length + 1}>Data freshness</th>
                </tr>
                <tr>
                  <th scope="row">Last observation</th>
                  {columns.map((column) => (
                    <td key={column.key}>{formatShortDate(column.account.observedAt, timezone)}</td>
                  ))}
                </tr>
                <tr>
                  <th scope="row">Latest published in sample</th>
                  {columns.map((column) => (
                    <td key={column.key} className={!column.account.posting?.latestPublishedAt ? 'is-muted' : undefined}>
                      {formatShortDate(column.account.posting?.latestPublishedAt, timezone)}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
          {columns.length >= 4 ? (
            <p className="ugc-cmp-scroll-hint">Scroll horizontally to review all selected subjects.</p>
          ) : null}

          <div className="ugc-cmp-section">
            <h3>Observed performance charts</h3>
            <p>Partial samples are not a ranking. Missing views are omitted, not drawn as zero.</p>
            <div className="ugc-cmp-charts" aria-label="Performance charts">
              <GroupedBars title="Observed likes" note="Like counts only." rows={chartRows} series={[{ key: 'likes', name: 'Likes', color: '#9f1239' }]} />
              <GroupedBars title="Observed comments" note="Comment counts only." rows={chartRows} series={[{ key: 'comments', name: 'Comments', color: '#44403c' }]} />
              <GroupedBars title="Observed views" note="View counts only." rows={chartRows} series={[{ key: 'views', name: 'Views', color: '#0f766e' }]} />
            </div>
          </div>

          {report.genres?.availability === 'present' ? (
            <div className="ugc-cmp-section">
              <h3>Genre comparison notes</h3>
              <p>Shared genres: {(report.genres.comparison?.sharedGenres || []).join(', ') || 'none'}.</p>
              <p>{report.genres.comparison?.sampleNote || 'Sample sizes limit this comparison.'}</p>
            </div>
          ) : (
            <div className="ugc-cmp-section">
              <h3>Genre comparison notes</h3>
              <p>Genre classification is unavailable or coverage is incomplete. Missing content intelligence is not treated as unsuitability.</p>
            </div>
          )}

          {(report.insights || []).length ? (
            <div className="ugc-cmp-section">
              <h3>Deterministic insights</h3>
              <ul className="ugc-cmp-meta-list">
                {(report.insights || []).map((insight) => (
                  <li key={insight.id}>{insight.statement}</li>
                ))}
              </ul>
              <p style={{ marginTop: 8 }}>
                Overall ranking: {report.rankings?.overall?.status || 'unsupported'}. {report.rankings?.overall?.reason}
              </p>
            </div>
          ) : null}

          {columns.some((column) => (column.account.posting?.weekdayDistribution || []).length) ? (
            <div className="ugc-cmp-section">
              <h3>Publishing activity</h3>
              <p>Hour and weekday counts describe the collected sample. They are not a recommended posting time.</p>
              {columns.map((column) => (
                <div key={column.key} style={{ marginTop: 10 }}>
                  <DistributionChart title={`${column.name} weekdays`} rows={column.account.posting.weekdayDistribution} label="Posts" />
                </div>
              ))}
            </div>
          ) : null}
        </>
      ) : null}
    </section>
  );
}
