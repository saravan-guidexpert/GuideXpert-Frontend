import { formatNumber } from '../format';

function Metric({ label, value, loading, unavailable }) {
  let shown = '—';
  let muted = true;
  if (loading) {
    shown = 'Loading';
  } else if (unavailable) {
    shown = 'Unavailable';
  } else if (typeof value === 'number' && Number.isFinite(value)) {
    shown = formatNumber(value);
    muted = false;
  }

  return (
    <article>
      <span>{label}</span>
      <strong className={muted ? 'is-muted' : undefined}>{shown}</strong>
    </article>
  );
}

export default function ClassificationMetrics({ data, loading, unavailable }) {
  const sample = data?.sample || {};
  return (
    <section className="ugc-genre-metrics" aria-label="Classification coverage">
      <Metric label="Eligible" value={data?.eligible} loading={loading} unavailable={unavailable && data?.eligible == null} />
      <Metric label="Classified" value={sample.classified} loading={loading} unavailable={unavailable} />
      <Metric label="Pending" value={data?.pending ?? sample.pending} loading={loading} unavailable={unavailable} />
      <Metric label="Review required" value={data?.reviewRequired ?? sample.reviewRequired} loading={loading} unavailable={unavailable} />
      <Metric label="Unclassified" value={sample.unclassified} loading={loading} unavailable={unavailable} />
      <Metric label="Collected in view" value={sample.content} loading={loading} unavailable={unavailable} />
    </section>
  );
}
