import { Link } from 'react-router-dom';
import { LuArrowUpRight } from 'react-icons/lu';
import { contentIdentity, stateLabel } from './constants';
import { formatNumber } from '../format';

export default function HumanReviewSummary({ items, loading }) {
  const preview = (items || []).slice(0, 5);

  return (
    <section className="ugc-genre-panel" aria-label="Human review summary">
      <div className="ugc-genre-panel-head">
        <div>
          <h2>Human review workspace</h2>
          <p>
            {loading
              ? 'Loading stored review records.'
              : `${formatNumber(items?.length || 0)} stored review record${(items?.length || 0) === 1 ? '' : 's'}. Statuses are not all pending.`}
          </p>
        </div>
        <Link className="ugc-genre-btn is-ghost" to="/ugc/admin/genres/review">
          Open review studio <LuArrowUpRight size={14} aria-hidden="true" />
        </Link>
      </div>

      {loading ? null : items.length === 0 ? (
        <p className="ugc-genre-empty">No stored review records. No live classification was requested.</p>
      ) : (
        <details className="ugc-genre-disclosure">
          <summary>Preview stored records</summary>
          <ul className="ugc-genre-review-preview">
            {preview.map((item) => (
              <li key={item.attemptId || item.classificationId || item.contentId}>
                <div>
                  <strong>{contentIdentity(item)}</strong>
                  <p className="ugc-genre-meta">
                    {item.platform === 'youtube' ? 'YouTube' : item.platform === 'instagram' ? 'Instagram' : 'Platform not stored'}
                    {' · '}
                    {item.contentType || item.contentFormat || 'Format not stored'}
                  </p>
                </div>
                <span className={`ugc-genre-pill${/review|insufficient|unclassified/i.test(item.state || '') ? ' is-review' : ''}`}>
                  {stateLabel(item.state)}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
