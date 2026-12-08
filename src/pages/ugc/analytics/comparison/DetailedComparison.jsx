import { Fragment } from 'react';
import { LuChevronDown, LuTableProperties } from 'react-icons/lu';
import OriginalLinkActions from '../../OriginalLink.jsx';
import { METRIC_GROUPS } from './constants';
import {
  columnsOf,
  formatShortDate,
  handleText,
  humanize,
  intervalText,
  metricState,
  platformLabel,
} from './helpers';

function cellState(metric, percent, kind) {
  const state = metricState(metric, percent);
  if (kind !== 'interval') return state;
  return { ...state, text: intervalText(metric) };
}

function subjectGenres(report, column) {
  if (report?.genres?.availability !== 'present') return null;
  const reportForSubject = (report.genres.subjects || [])
    .find((row) => row.subject === column.subject)?.report;
  const distribution = reportForSubject?.primaryDistribution || [];
  if (distribution.length) {
    return distribution.slice(0, 4).map((row) => `${humanize(row.genre)} ${row.count}`);
  }
  const distinct = (report.genres.comparison?.distinctGenres || [])
    .find((row) => row.subject === column.subject);
  return (distinct?.genres || []).map((genre) => humanize(genre));
}

export default function DetailedComparison({ report, subjects, timezone }) {
  const columns = columnsOf(report, subjects);
  if (columns.length === 0) return null;

  return (
    <details className="ugc-cmp-details" id="cmp-detailed-comparison">
      <summary>
        <span className="ugc-cmp-details-icon" aria-hidden="true">
          <LuTableProperties size={17} />
        </span>
        <span className="ugc-cmp-details-copy">
          <strong>Detailed comparison</strong>
          <span>
            {columns.length} {columns.length === 1 ? 'column' : 'columns'} · {METRIC_GROUPS.length} metric groups ·
            content intelligence and freshness
          </span>
        </span>
        <span className="ugc-cmp-details-chevron" aria-hidden="true">
          <LuChevronDown size={16} />
        </span>
      </summary>

      <div className="ugc-cmp-details-body">
        <div className="ugc-cmp-table-scroll">
          <table className="ugc-cmp-matrix">
            <thead>
              <tr>
                <th scope="col">Metric</th>
                {columns.map((column) => (
                  <th scope="col" key={column.key}>
                    <span className="ugc-cmp-matrix-subject">
                      <i style={{ background: column.color }} aria-hidden="true" />
                      <span>{column.subjectName}</span>
                    </span>
                    <small>
                      {column.multiAccount
                        ? `${platformLabel(column.platform)} · ${handleText(column.handle) || column.handle}`
                        : `${platformLabel(column.platform)} · ${column.scope === 'creator' ? 'Creator' : 'Account'} scope`}
                    </small>
                  </th>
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
                        const metric = column.account.metrics?.[key];
                        const state = cellState(metric, percent, kind);
                        return (
                          <td key={column.key}>
                            <span className={`ugc-cmp-metric-value is-${state.state}`} title={state.title}>
                              {state.text}
                            </span>
                            {metric?.contributingCount != null ? (
                              <small className="ugc-cmp-contributing">n={metric.contributingCount}</small>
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
                <th scope="row">Primary genres</th>
                {columns.map((column) => {
                  const genres = subjectGenres(report, column);
                  return (
                    <td key={column.key} className={genres && genres.length ? undefined : 'is-muted'}>
                      {genres === null ? (
                        'Not shown'
                      ) : genres.length ? (
                        <ul className="ugc-cmp-cell-chips">
                          {genres.map((genre) => <li key={genre}>{genre}</li>)}
                        </ul>
                      ) : (
                        '—'
                      )}
                    </td>
                  );
                })}
              </tr>
              <tr>
                <th scope="row">Recorded formats</th>
                {columns.map((column) => {
                  const formats = (column.account.formats || []).filter((row) => row.count > 0);
                  return (
                    <td key={column.key} className={formats.length ? undefined : 'is-muted'}>
                      {formats.length
                        ? formats.map((row) => `${humanize(row.format)} ${row.count}`).join(' · ')
                        : '—'}
                    </td>
                  );
                })}
              </tr>
              <tr>
                <th scope="row">Top content</th>
                {columns.map((column) => {
                  const top = column.account.topContent;
                  return (
                    <td key={column.key} className={top ? undefined : 'is-muted'}>
                      {top
                        ? <OriginalLinkActions variant="text" permalink={top.permalink} platform={top.platform || column.account.platform} format={top.format} />
                        : '—'}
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
                <th scope="row">Latest publication in sample</th>
                {columns.map((column) => (
                  <td key={column.key} className={column.account.posting?.latestPublishedAt ? undefined : 'is-muted'}>
                    {column.account.posting?.latestPublishedAt
                      ? formatShortDate(column.account.posting.latestPublishedAt, timezone)
                      : '—'}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>

        <div className="ugc-cmp-details-foot">
          <ul className="ugc-cmp-state-legend" aria-label="Value state legend">
            <li><i className="is-present" aria-hidden="true" />Stored value</li>
            <li><i className="is-missing" aria-hidden="true" />Missing or unavailable</li>
            <li><i className="is-unsupported" aria-hidden="true" />Unsupported or not combined</li>
            <li><i className="is-restricted" aria-hidden="true" />Not calculated for YouTube</li>
          </ul>
          <p>
            n is the number of contributing observations. Sample-limited metrics describe the collected subset
            only; they are never extrapolated to the provider lifetime total.
          </p>
        </div>
      </div>
    </details>
  );
}
