import { Link } from 'react-router-dom';
import { LuArrowUpRight } from 'react-icons/lu';
import { formatNumber } from '../format';

export default function GenreDistributionPanel({ data, loading, unavailable }) {
  const rows = (data?.distribution || []).filter((row) => row && row.count > 0);
  const max = rows.reduce((sum, row) => Math.max(sum, row.count || 0), 0);
  const classified = data?.sample?.classified ?? 0;

  return (
    <section className="ugc-genre-analysis-pane" aria-label="Genre distribution">
      <div className="ugc-genre-panel-head">
        <div>
          <h2>Genre composition</h2>
          <p>Shares use the classified sample only, not every eligible post.</p>
        </div>
      </div>

      {loading ? (
        <p className="ugc-genre-empty">Loading stored genre distribution.</p>
      ) : unavailable || classified === 0 || rows.length === 0 ? (
        <div className="ugc-genre-empty">
          <strong>No classified content yet</strong>
          <p>Genre insights will appear when stored classifications are available.</p>
          <Link className="ugc-genre-btn" to="/ugc/admin/genres/review">
            View review queue <LuArrowUpRight size={14} aria-hidden="true" />
          </Link>
        </div>
      ) : rows.length === 1 ? (
        <div className="ugc-genre-composition-single">
          <p className="ugc-genre-eyebrow">Classified sample</p>
          <h3>{rows[0].name || rows[0].genre}</h3>
          <p>
            <strong>{formatNumber(rows[0].count)}</strong>
            {' '}
            classified item{rows[0].count === 1 ? '' : 's'}
          </p>
          <p>
            {classified > 0 ? `${Math.round((rows[0].count / classified) * 100)}% of the classified sample` : 'Share unavailable'}
          </p>
          <p className="ugc-genre-meta">One stored classification does not describe a creator&apos;s whole profile.</p>
        </div>
      ) : (
        <ul className="ugc-genre-dist-list">
          {rows.map((row) => {
            const share = classified > 0 ? (row.count / classified) * 100 : null;
            const width = max > 0 ? (row.count / max) * 100 : 0;
            return (
              <li key={row.genre}>
                <div className="ugc-genre-status-row">
                  <span>{row.name || row.genre}</span>
                  <strong>
                    {formatNumber(row.count)}
                    {share == null ? '' : ` · ${share.toFixed(0)}% of the classified sample`}
                  </strong>
                </div>
                <div className="ugc-genre-bar is-classified" aria-hidden="true">
                  <i style={{ width: `${width}%` }} />
                </div>
                {row.evidenceNote ? <p className="ugc-genre-meta">{row.evidenceNote}</p> : null}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
