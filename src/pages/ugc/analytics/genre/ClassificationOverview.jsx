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
      <div className={`ugc-genre-bar is-${tone}${safeCount === 0 ? ' is-empty' : ''}`} aria-hidden="true">
        <i style={{ width: `${width}%` }} />
      </div>
    </li>
  );
}

export default function ClassificationOverview({ data, loading, unavailable, activeStatus = '' }) {
  if (loading) {
    return (
      <section className="ugc-genre-analysis-pane" aria-label="Classification overview">
        <div className="ugc-genre-panel-head">
          <div>
            <h2>Classification overview</h2>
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
            <h2>Classification overview</h2>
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
  const queued = data.queued ?? sample.queued ?? data.pending ?? sample.pending ?? 0;
  const failed = data.failed ?? sample.failed;
  const showFailed = typeof failed === 'number' && Number.isFinite(failed) && (failed > 0 || activeStatus === 'failed');

  return (
    <section className="ugc-genre-analysis-pane" aria-label="Classification overview">
      <div className="ugc-genre-panel-head">
        <h2>Classification overview</h2>
      </div>
      <ul className="ugc-genre-status-list">
        <StatusBar label="Classified" count={classified} total={eligible} tone="classified" />
        <StatusBar label="Review required" count={reviewRequired} total={eligible} tone="review" />
        <StatusBar label="Queued" count={queued} total={eligible} tone="pending" />
        <StatusBar label="Unclassified" count={unclassified} total={eligible} tone="unclassified" />
        {showFailed ? <StatusBar label="Failed" count={failed} total={eligible} tone="failed" /> : null}
      </ul>
      <p className="ugc-genre-meta ugc-genre-coverage-note">Statuses can overlap across {formatNumber(eligible)} eligible items.</p>
    </section>
  );
}
