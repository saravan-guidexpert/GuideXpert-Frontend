import { useState } from 'react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { LuChevronDown, LuHistory } from 'react-icons/lu';
import { formatNumber, formatTimestamp } from '../format';
import { HISTORY_METRICS, compactNumber, historyModel, momentumModel, MOMENTUM_UNAVAILABLE } from './contentModel';

function tickFormatter(timezone, spanMs) {
  const formatter = new Intl.DateTimeFormat('en-IN', spanMs < 2 * 24 * 3600 * 1000
    ? { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: timezone }
    : { day: 'numeric', month: 'short', timeZone: timezone });
  return (value) => formatter.format(new Date(value));
}

function HistoryTooltip({ active, payload, metricLabel, timezone }) {
  if (!active || !payload?.length) return null;
  const point = payload[0].payload;
  return (
    <div className="cx-tooltip">
      <strong>{formatTimestamp(point.observedAt, timezone)}</strong>
      <span>{metricLabel}: {formatNumber(point.value)}</span>
    </div>
  );
}

function Momentum({ model, observationsEnough }) {
  if (!observationsEnough) {
    return (
      <div className="cx-momentum is-quiet">
        <strong>{MOMENTUM_UNAVAILABLE.title}</strong>
        <p>{MOMENTUM_UNAVAILABLE.body}</p>
      </div>
    );
  }
  if (model.kind === 'loading') return <p className="cx-help" role="status">Loading stored change and momentum.</p>;
  if (model.kind === 'error') return <p className="cx-help" role="status">Change and momentum could not be loaded. {model.message}</p>;
  if (model.kind === 'unavailable' || model.kind === 'withheld') {
    return (
      <div className="cx-momentum is-quiet">
        <strong>{model.title}</strong>
        <p>{model.body}</p>
      </div>
    );
  }
  return (
    <div className="cx-momentum">
      {model.fixtureLabel ? <p className="cx-notice-inline">{model.fixtureLabel}</p> : null}
      <dl className="cx-changes">
        {model.rows.map((row) => (
          <div key={row.key}>
            <dt>{row.label}</dt>
            <dd className={row.text === 'Unavailable' ? 'is-quiet' : undefined}>{row.text}</dd>
          </div>
        ))}
        <div>
          <dt>Momentum</dt>
          <dd className={model.momentum.available ? undefined : 'is-quiet'}>{model.momentum.available ? model.momentum.label : model.momentum.title}</dd>
        </div>
      </dl>
      <p className="cx-help">
        {model.hasChange ? 'Changes compare the two most recent stored observations. ' : ''}
        {model.momentum.available ? model.momentum.definition : `${model.momentum.body}${model.momentum.detail ? ` ${model.momentum.detail}` : ''}`}
      </p>
    </div>
  );
}

function Snapshot({ history, timezone }) {
  return (
    <div className="cx-snapshot">
      <div className="cx-snapshot-head">
        <h3 className="cx-kicker">Latest snapshot</h3>
        <span>{formatTimestamp(history.observedAt, timezone)}</span>
      </div>
      <ul className="cx-snapshot-values">
        {history.values.map((metric) => (
          <li key={metric.key}>
            <span>{metric.label}</span>
            <strong className={metric.model.state === 'value' ? undefined : 'is-quiet'}>
              {metric.model.state === 'value' ? metric.model.exact : metric.model.text}
            </strong>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Chart({ history, timezone }) {
  const [selected, setSelected] = useState(history.defaultKey);
  const active = history.series.find((entry) => entry.key === selected) || history.series[0];
  const label = HISTORY_METRICS.find((metric) => metric.key === active.key)?.label || active.label;
  const data = active.points.map((point) => ({ t: point.time, value: point.value, observedAt: point.observedAt }));
  const span = data.length > 1 ? data[data.length - 1].t - data[0].t : 0;
  const chartable = data.length >= 2;

  return (
    <div className="cx-chart-block">
      <div className="cx-chart-head">
        <div className="cx-segmented" role="group" aria-label="Metric to chart">
          {history.series.map((entry) => (
            <button
              key={entry.key}
              type="button"
              aria-pressed={entry.key === active.key}
              className={entry.key === active.key ? 'is-active' : undefined}
              onClick={() => setSelected(entry.key)}
            >
              {entry.label}
            </button>
          ))}
        </div>
        <span className="cx-subtle">{data.length} {data.length === 1 ? 'observation' : 'observations'} of {label.toLowerCase()}</span>
      </div>

      {chartable ? (
        <div className="cx-chart" role="img" aria-label={`${label} across ${data.length} stored observations, from ${formatNumber(data[0].value)} to ${formatNumber(data[data.length - 1].value)}`}>
          <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 640, height: 260 }}>
            <LineChart data={data} margin={{ top: 10, right: 20, bottom: 0, left: 0 }}>
              <CartesianGrid stroke="var(--cx-line)" vertical={false} />
              <XAxis
                dataKey="t"
                type="number"
                scale="time"
                domain={['dataMin', 'dataMax']}
                tickFormatter={tickFormatter(timezone, span)}
                tick={{ fill: 'var(--cx-muted)', fontSize: 12 }}
                stroke="var(--cx-line)"
                tickLine={false}
                padding={{ left: 12, right: 12 }}
              />
              <YAxis
                domain={['auto', 'auto']}
                tickFormatter={(value) => compactNumber(value)}
                tick={{ fill: 'var(--cx-muted)', fontSize: 12 }}
                width={56}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip content={<HistoryTooltip metricLabel={label} timezone={timezone} />} cursor={{ stroke: 'var(--cx-line)' }} />
              <Line
                type="linear"
                dataKey="value"
                name={label}
                stroke="var(--cx-ink)"
                strokeWidth={2}
                dot={{ r: 3.5, fill: 'var(--cx-surface)', stroke: 'var(--cx-ink)', strokeWidth: 2 }}
                activeDot={{ r: 5, fill: 'var(--cx-ink)', stroke: 'var(--cx-surface)' }}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <p className="cx-empty is-compact">
          Only one {label.toLowerCase()} value is stored ({formatNumber(data[0].value)} at {formatTimestamp(data[0].observedAt, timezone)}). That is not enough to chart.
        </p>
      )}

      <p className="cx-help">
        Each marker is a stored observation. Values between observations are not estimated and missing observations are not filled in. Times are shown in {timezone}.
      </p>

      <details className="cx-disclosure is-flat">
        <summary><span>Stored {label.toLowerCase()} values</span><LuChevronDown size={15} aria-hidden="true" /></summary>
        <div className="cx-disclosure-body">
          <table className="cx-table">
            <thead><tr><th scope="col">Observed</th><th scope="col">{label}</th></tr></thead>
            <tbody>
              {data.map((point) => (
                <tr key={point.observedAt}>
                  <td>{formatTimestamp(point.observedAt, timezone)}</td>
                  <td>{formatNumber(point.value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}

/**
 * Adapts to what is stored. No observation, one observation and several are
 * three different layouts. A chart only appears when there is something to
 * draw, and nothing between observations is estimated.
 */
export default function ObservationHistory({ history, timezone, performance, performanceError, performanceLoading, platform }) {
  const model = historyModel(history);
  const momentum = momentumModel({ performance, error: performanceError, loading: performanceLoading });
  const count = model.observations ?? 0;

  let body;
  if (model.state === 'restricted') {
    body = (
      <p className="cx-empty is-compact">
        Historical metrics are withheld for {platform === 'youtube' ? 'YouTube' : 'this'} content until derived analytics are approved. Stored observations are not shown here.
      </p>
    );
  } else if (model.state === 'none') {
    body = <p className="cx-empty is-compact">No stored observations are available for this content.</p>;
  } else if (model.state === 'values_missing') {
    body = <p className="cx-empty is-compact">An observation is stored, but none of its metric values were recorded. Missing values are not shown as zero.</p>;
  } else if (model.state === 'single') {
    body = (
      <>
        <Snapshot history={model} timezone={timezone} />
        <p className="cx-help">Historical growth requires additional observations.</p>
        <Momentum model={momentum} observationsEnough={false} />
      </>
    );
  } else {
    body = (
      <>
        <Chart history={model} timezone={timezone} />
        <Momentum model={momentum} observationsEnough />
      </>
    );
  }

  return (
    <section className="cx-panel cx-history" aria-label="Observation history">
      <header className="cx-panel-head">
        <div>
          <h2 className="cx-heading">
            <LuHistory size={16} aria-hidden="true" className="cx-heading-icon" />
            Observation history
          </h2>
          <p className="cx-subtle">Stored provider observations over time. These are not live counts.</p>
        </div>
        {count ? <span className="cx-panel-aside">{count} stored {count === 1 ? 'observation' : 'observations'}</span> : null}
      </header>
      {body}
    </section>
  );
}
