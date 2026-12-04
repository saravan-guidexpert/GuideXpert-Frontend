import { formatNumber } from '../format';

function StatusBar({ label, count, total, tone }) {
  const safeTotal = typeof total === 'number' && total > 0 ? total : 0;
  const safeCount = typeof count === 'number' && Number.isFinite(count) ? count : 0;
  const width = safeTotal > 0 ? Math.min(100, (safeCount / safeTotal) * 100) : 0;
  return (
    <li>
      <div className="ugc-genre-status-row">
        <span>{label}</span>
        <strong>{formatNumber(safeCount)}</strong>
      </div>
      <div className={`ugc-genre-bar is-${tone}`} aria-hidden="true">
        <i style={{ width: `${width}%` }} />
      </div>
    </li>
  );
}

export default function ClassificationOverview({ data, loading, unavailable }) {
  if (loading) {
    return (
      <section className="ugc-genre-analysis-pane" aria-label="Classification overview">
        <div className="ugc-genre-panel-head">
          <div>
            <h2>Classification coverage</h2>
            <p>Loading stored classification statuses.</p>
          </div>
        </div>
      </section>
    );
  }

  if (unavailable || !data) {
    return (
      <section className="ugc-genre-analysis-pane" aria-label="Classification overview">
        <div className="ugc-genre-panel-head">
          <div>
            <h2>Classification coverage</h2>
            <p>Status bars will appear when stored classifications are available.</p>
          </div>
        </div>
      </section>
    );
  }

  const sample = data.sample || {};
  const eligible = typeof data.eligible === 'number' ? data.eligible : (sample.content || 0);
  const classified = sample.classified ?? 0;
  const reviewRequired = data.reviewRequired ?? sample.reviewRequired ?? 0;
  const unclassified = sample.unclassified ?? 0;
  const pending = data.pending ?? sample.pending ?? 0;

  return (
    <section className="ugc-genre-analysis-pane" aria-label="Classification overview">
      <div className="ugc-genre-panel-head">
        <div>
          <h2>Classification overview</h2>
          <p>Independent status counts from stored classifications. These categories are not mutually exclusive.</p>
        </div>
      </div>
      <ul className="ugc-genre-status-list">
        <StatusBar label="Classified" count={classified} total={eligible} tone="classified" />
        <StatusBar label="Review required" count={reviewRequired} total={eligible} tone="review" />
        <StatusBar label="Unclassified" count={unclassified} total={eligible} tone="unclassified" />
        <StatusBar label="Pending" count={pending} total={eligible} tone="pending" />
      </ul>
      <p className="ugc-genre-eligible">
        Eligible population <strong>{formatNumber(eligible)}</strong>
      </p>
    </section>
  );
}
