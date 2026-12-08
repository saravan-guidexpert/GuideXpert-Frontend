import { useMemo, useState } from 'react';
import { LuCalendarDays } from 'react-icons/lu';
import { Panel } from './Panel';
import { columnsOf } from './helpers';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function weekdayCounts(account) {
  const rows = account?.posting?.weekdayDistribution || [];
  return WEEKDAYS.map((weekday) => {
    const row = rows.find((item) => String(item.weekday || '').slice(0, 3).toLowerCase() === weekday.toLowerCase());
    return row?.count || 0;
  });
}

function hourCounts(account) {
  const rows = account?.posting?.hourDistribution || [];
  return Array.from({ length: 24 }, (_, hour) => ({
    hour,
    count: rows.find((item) => Number(item.hour) === hour)?.count || 0,
  }));
}

function hasUsableHours(account) {
  return (account?.posting?.hourDistribution || []).some((row) => Number(row.count) > 0);
}

function ChartMeta({ row, total, span }) {
  return (
    <span className="ugc-cmp-activity-meta">
      {row.multiAccount ? `${row.subjectName} · ${row.handle}` : row.subjectName}
      <small>{total} collected in {span}</small>
    </span>
  );
}

export default function PublishingPatterns({ report, subjects }) {
  const rows = columnsOf(report, subjects);
  const supportsHour = rows.some((row) => hasUsableHours(row.account));
  const [mode, setMode] = useState('weekday');

  const weekdayRows = useMemo(() => rows.map((row) => {
    const counts = weekdayCounts(row.account);
    return { row, counts, total: counts.reduce((sum, count) => sum + count, 0) };
  }), [rows]);
  const hourRows = useMemo(() => rows.map((row) => {
    const counts = hourCounts(row.account);
    return { row, counts, total: counts.reduce((sum, item) => sum + item.count, 0) };
  }), [rows]);

  const active = mode === 'hour' && supportsHour ? hourRows : weekdayRows;
  const max = active.reduce((highest, item) => {
    const values = item.counts.map((count) => (typeof count === 'number' ? count : count.count));
    return Math.max(highest, ...values, 0);
  }, 0);
  const denominator = max > 0 ? max : 1;

  const hasData = active.some((item) => item.total > 0);

  return (
    <Panel
      className="ugc-cmp-activity"
      title="Publishing patterns"
      subtitle="Collected sample counts. These are not recommended posting times."
      actions={supportsHour ? (
        <div className="ugc-cmp-segmented" role="group" aria-label="Publishing aggregation">
          <button type="button" aria-pressed={mode === 'weekday'} onClick={() => setMode('weekday')}>Weekday</button>
          <button type="button" aria-pressed={mode === 'hour'} onClick={() => setMode('hour')}>Hour</button>
        </div>
      ) : <span className="ugc-cmp-panel-tag"><LuCalendarDays size={12} aria-hidden="true" /> Weekday</span>}
    >
      {!hasData ? (
        <div className="ugc-cmp-note" role="status">
          <strong>No dated publications in the sample</strong>
          <p>Weekday counts appear only when collected content has a stored publication timestamp.</p>
        </div>
      ) : (
        <div className={`ugc-cmp-activity-scroll is-${mode === 'hour' && supportsHour ? 'hour' : 'weekday'}`}>
          <div className="ugc-cmp-activity-chart">
            <div className="ugc-cmp-activity-axis" aria-hidden="true">
              <span />
              <div>
                {(mode === 'hour' && supportsHour
                  ? Array.from({ length: 24 }, (_, hour) => hour)
                  : WEEKDAYS
                ).map((label) => (
                  <span key={label}>
                    {(mode === 'hour' && supportsHour) ? (Number(label) % 3 === 0 ? label : '') : label}
                  </span>
                ))}
              </div>
              <span />
            </div>

            {active.map(({ row, counts, total }) => (
              <div
                key={row.key}
                className="ugc-cmp-activity-row"
                aria-label={`${row.subjectName}: ${total} collected publications`}
              >
                <ChartMeta row={row} total={total} span={mode === 'hour' && supportsHour ? 'hours' : 'weekdays'} />
                <div className="ugc-cmp-activity-bars">
                  {counts.map((entry) => {
                    const count = typeof entry === 'number' ? entry : entry.count;
                    const key = typeof entry === 'number' ? entry : entry.hour;
                    return (
                      <span key={key} className="ugc-cmp-activity-slot" title={`${row.subjectName} · ${count} collected`}>
                        <i
                          style={{
                            height: count > 0 ? `${Math.max(8, (count / denominator) * 100)}%` : '0%',
                            background: row.color,
                          }}
                        />
                      </span>
                    );
                  })}
                </div>
                <span className="ugc-cmp-activity-total">{total}</span>
              </div>
            ))}
          </div>
        </div>
      )}
      <p className="ugc-cmp-footnote">
        Observed publication counts describe the collected sample only. No historical records are inferred and no
        scheduling recommendation is produced.
      </p>
    </Panel>
  );
}
