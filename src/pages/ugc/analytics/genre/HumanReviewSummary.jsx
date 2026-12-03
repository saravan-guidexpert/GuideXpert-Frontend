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
          <h2>Human review</h2>
          <p>
            {loading
              ? 'Loading stored review records.'
              : `${formatNumber(items?.length || 0)} stored review record${(items?.length || 0) === 1 ? '' : 's'} in queue.`}
          </p>
        </div>
        <Link className="ugc-genre-btn is-ghost" to="/ugc/admin/genres/review">
          View review queue <LuArrowUpRight size={14} aria-hidden="true" />
        </Link>
      </div>

      {loading ? null : items.length === 0 ? (
        <p className="ugc-genre-empty">The classification queue is empty. No live classification was requested.</p>
      ) : (
        <ul className="ugc-genre-review-preview">
          {preview.map((item) => (
            <li key={item.attemptId}>
              <div>
                <strong>{contentIdentity(item)}</strong>
                <p className="ugc-genre-meta">
                  {(item.influencers || [])[0] || 'Creator not stored'}
                  {' · '}
                  {item.platform || 'platform unknown'}
                  {' · '}
                  {item.contentType || item.contentFormat || 'format unknown'}
                </p>
                {item.reviewReason ? <p className="ugc-genre-meta">{item.reviewReason}</p> : null}
                <p className="ugc-genre-tech" title={item.classificationId || item.contentId}>
                  id {(item.classificationId || item.contentId || '').slice(0, 12)}…
                </p>
              </div>
              <span className={`ugc-genre-pill${/review|insufficient|unclassified/i.test(item.state || '') ? ' is-review' : ''}`}>
                {stateLabel(item.state)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
