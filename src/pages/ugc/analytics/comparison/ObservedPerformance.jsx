import { LuChartNoAxesColumnIncreasing } from 'react-icons/lu';
import { Panel } from './Panel';
import { columnsOf, metricState } from './helpers';

const METRICS = [
  {
    id: 'viewsTotal',
    label: 'Observed views',
    note: 'Sum of usable view observations in the collected sample.',
  },
  {
    id: 'likesTotal',
    label: 'Observed likes',
    note: 'Sum of usable like observations in the collected sample.',
  },
  {
    id: 'commentsTotal',
    label: 'Observed comments',
    note: 'Sum of usable comment observations in the collected sample.',
  },
];

function rowLabel(column) {
  return column.multiAccount
    ? `${column.subjectName} · ${column.handle}`
    : column.subjectName;
}

export default function ObservedPerformance({ report, subjects }) {
  const columns = columnsOf(report, subjects);
  const hasAny = METRICS.some((metric) => columns.some((column) => {
    const state = metricState(column.account.metrics?.[metric.id]);
    return state.state === 'present';
  }));

  return (
    <Panel
      className="ugc-cmp-performance"
      title="Observed performance"
      subtitle="Collected content only. Each metric uses its own scale."
      actions={<span className="ugc-cmp-panel-tag">Sample totals</span>}
    >
      {!hasAny ? (
        <div className="ugc-cmp-note" role="status">
          <strong>No usable observation totals</strong>
          <p>Stored likes, comments and views do not contain a usable value for this selection.</p>
        </div>
      ) : null}

      <div className="ugc-cmp-metric-stack">
        {METRICS.map((metricSpec) => {
          const rows = columns.map((column) => {
            const metric = column.account.metrics?.[metricSpec.id];
            const state = metricState(metric);
            return { column, metric, state };
          });
          const max = rows.reduce((highest, row) => (
            row.state.state === 'present' && Number.isFinite(row.state.value)
              ? Math.max(highest, row.state.value)
              : highest
          ), 0);
          const denominator = max > 0 ? max : 1;

          return (
            <section key={metricSpec.id} className="ugc-cmp-metric-group" aria-label={metricSpec.label}>
              <div className="ugc-cmp-metric-group-head">
                <h3>{metricSpec.label}</h3>
                <p>{metricSpec.note}</p>
              </div>
              <ul className="ugc-cmp-bars">
                {rows.map(({ column, metric, state }) => {
                  const width = state.state === 'present' && Number.isFinite(state.value)
                    ? Math.max(state.value > 0 ? 1.5 : 0, (state.value / denominator) * 100)
                    : 0;
                  return (
                    <li key={column.key} className="ugc-cmp-bar-row">
                      <span className="ugc-cmp-bar-label" title={`${column.name}${column.multiAccount ? '' : ''}`}>
                        <i style={{ background: column.color }} aria-hidden="true" />
                        <span>{rowLabel(column)}</span>
                      </span>
                      <span className="ugc-cmp-bar-track" aria-hidden="true">
                        {state.state === 'present' ? (
                          <span className="ugc-cmp-bar-fill" style={{ width: `${width}%`, background: column.color }} />
                        ) : (
                          <span className={`ugc-cmp-bar-empty is-${state.state}`} title={state.title}>
                            {state.text}
                          </span>
                        )}
                      </span>
                      <span className={`ugc-cmp-bar-value is-${state.state}`} title={state.title}>
                        {state.text}
                        {state.state === 'present' && metric?.contributingCount != null ? (
                          <small>{metric.contributingCount} items</small>
                        ) : null}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>

      <p className="ugc-cmp-footnote">
        <LuChartNoAxesColumnIncreasing size={13} aria-hidden="true" />
        Bar lengths are comparable within one metric only. Missing and restricted values are never drawn as zero.
      </p>
    </Panel>
  );
}
