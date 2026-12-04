import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatNumber, formatTimestamp } from './format';
import OriginalLinkActions from '../OriginalLink.jsx';

const COLORS = {
  likes: '#1e3a5f',
  comments: '#9a3412',
  views: '#0f766e',
  count: '#334155',
};

function ChartFrame({ title, children, note }) {
  return (
    <section className="rounded-lg border border-slate-200 bg-white p-4">
      <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
      {note ? <p className="mt-1 text-xs text-slate-500">{note}</p> : null}
      <div className="mt-3 h-56 w-full min-w-0">{children}</div>
    </section>
  );
}

function usablePoints(points) {
  return (points || []).filter((point) => point && (point.availability === 'present' || point.availability === 'zero' || point.value != null) && Number.isFinite(Number(point.value)));
}

export function ObservationChart({ title, points, label, color = COLORS.likes, timezone }) {
  const usable = usablePoints(points);
  if (usable.length === 0) {
    return <ChartFrame title={title}><p className="text-sm text-slate-600">No stored {label.toLowerCase()} observations.</p></ChartFrame>;
  }
  if (usable.length === 1) {
    return (
      <ChartFrame title={title} note="Historical growth unavailable: only one observation.">
        <p className="text-sm text-slate-700">
          {label}: {formatNumber(Number(usable[0].value))} at {formatTimestamp(usable[0].observedAt, timezone)}
        </p>
      </ChartFrame>
    );
  }
  const rows = usable.map((point) => ({
    label: formatTimestamp(point.observedAt, timezone),
    value: Number(point.value),
  }));
  return (
    <ChartFrame title={title} note="Each point is a stored observation. Missing days are not filled in.">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={rows}>
          <CartesianGrid stroke="#e2e8f0" />
          <XAxis dataKey="label" tick={{ fontSize: 11 }} />
          <YAxis tick={{ fontSize: 11 }} />
          <Tooltip />
          <Legend />
          <Line type="linear" dataKey="value" name={label} stroke={color} dot />
        </LineChart>
      </ResponsiveContainer>
      <ul className="sr-only">
        {rows.map((row) => <li key={`${row.label}-${row.value}`}>{label} {row.value} at {row.label}</li>)}
      </ul>
    </ChartFrame>
  );
}

export function DistributionChart({ title, rows, label }) {
  const data = (rows || []).filter((row) => row.count > 0).map((row) => ({
    label: row.weekday || row.format || `${row.hour}:00`,
    count: row.count,
  }));
  if (data.length === 0) {
    return <ChartFrame title={title}><p className="text-sm text-slate-600">No observed publications in this sample.</p></ChartFrame>;
  }
  return (
    <ChartFrame title={title} note="Counts describe the collected sample only.">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data}>
          <CartesianGrid stroke="#e2e8f0" />
          <XAxis dataKey="label" tick={{ fontSize: 11 }} />
          <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
          <Tooltip />
          <Legend />
          <Bar dataKey="count" name={label} fill={COLORS.count} />
        </BarChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}

export function GroupedBars({ title, note, rows, series }) {
  const data = rows || [];
  if (data.length === 0 || data.every((row) => series.every((item) => row[item.key] == null))) {
    return <ChartFrame title={title}><p className="text-sm text-slate-600">No comparable values for this chart.</p></ChartFrame>;
  }
  return (
    <ChartFrame title={title} note={note}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data}>
          <CartesianGrid stroke="#e2e8f0" />
          <XAxis dataKey="label" tick={{ fontSize: 11 }} interval={0} />
          <YAxis domain={[0, 'dataMax']} tick={{ fontSize: 11 }} />
          <Tooltip />
          <Legend />
          {series.map((item) => <Bar key={item.key} dataKey={item.key} name={item.name} fill={item.color} />)}
        </BarChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}

export function PerformanceBars({ items }) {
  const rows = (items || []).slice(0, 5).map((item) => ({
    label: item.platformContentId,
    likes: item.likes?.availability === 'present' || item.likes?.availability === 'zero' ? item.likes.value : null,
    item,
  })).filter((row) => row.likes != null);
  if (rows.length === 0) {
    return <ChartFrame title="Top collected content"><p className="text-sm text-slate-600">No usable like counts in this sample.</p></ChartFrame>;
  }
  return (
    <>
      <ChartFrame title="Top collected content" note="Ranked from the analyzed sample, not from a paginated slice.">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows}>
            <CartesianGrid stroke="#e2e8f0" />
            <XAxis dataKey="label" tick={{ fontSize: 11 }} />
            <YAxis tick={{ fontSize: 11 }} />
            <Tooltip />
            <Legend />
            <Bar dataKey="likes" name="Likes" fill={COLORS.likes} />
          </BarChart>
        </ResponsiveContainer>
      </ChartFrame>
      <ul className="mt-2 space-y-1 text-sm text-slate-700" aria-label="Original content for the top collected items">
        {rows.map((row) => (
          <li key={row.item.contentId || row.label}>
            {row.label}{' '}
            <OriginalLinkActions variant="text" permalink={row.item.permalink} platform={row.item.platform} format={row.item.format} />
          </li>
        ))}
      </ul>
    </>
  );
}
