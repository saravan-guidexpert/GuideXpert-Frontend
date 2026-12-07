import { formatNumber } from '../format';

function Metric({ label, value, loading, unavailable }) {
  let shown = '—';
  let muted = true;
  if (loading) {
    shown = 'Loading';
  } else if (typeof value === 'number' && Number.isFinite(value)) {
    shown = formatNumber(value);
    muted = false;
  } else if (unavailable) {
    shown = 'Unavailable';
  }

  return (
    <article>
      <span>{label}</span>
      <strong className={muted ? 'is-muted' : undefined}>{shown}</strong>
    </article>
  );
}

export default function ClassificationMetrics({ data, loading, apiUnavailable }) {
  const sample = data?.sample || {};
  const newPosts = data?.newPosts ?? sample.newPosts;
  const queued = data?.queued ?? sample.queued ?? data?.pending ?? sample.pending;
  const reviewRequired = data?.reviewRequired ?? sample.reviewRequired;
  const totalInView = sample.content ?? data?.eligible;

  return (
    <section className="ugc-genre-metrics" aria-label="Classification coverage">
      <Metric label="New posts" value={newPosts} loading={loading} unavailable={apiUnavailable} />
      <Metric label="Queued" value={queued} loading={loading} unavailable={apiUnavailable} />
      <Metric label="Classified" value={sample.classified} loading={loading} unavailable={apiUnavailable} />
      <Metric label="Review required" value={reviewRequired} loading={loading} unavailable={apiUnavailable} />
      <Metric label="Unclassified" value={sample.unclassified} loading={loading} unavailable={apiUnavailable} />
      <Metric label="Total in view" value={totalInView} loading={loading} unavailable={apiUnavailable} />
    </section>
  );
}
