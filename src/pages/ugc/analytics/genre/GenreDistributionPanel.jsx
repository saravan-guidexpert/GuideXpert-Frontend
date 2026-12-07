import { useState } from 'react';
import { Link } from 'react-router-dom';
import { LuArrowUpRight } from 'react-icons/lu';
import { formatNumber } from '../format';

const VISIBLE_GENRE_LIMIT = 7;

export default function GenreDistributionPanel({ data, loading, unavailable }) {
  const [expanded, setExpanded] = useState(false);
  const rows = [...(data?.distribution || [])]
    .filter((row) => row && row.count > 0)
    .sort((a, b) => (b.count || 0) - (a.count || 0) || String(a.name || a.genre).localeCompare(String(b.name || b.genre)));
  const max = rows.reduce((sum, row) => Math.max(sum, row.count || 0), 0);
  const classified = data?.sample?.classified ?? 0;
  const hasMore = rows.length > VISIBLE_GENRE_LIMIT;
  const visibleRows = expanded || !hasMore ? rows : rows.slice(0, VISIBLE_GENRE_LIMIT);

  return (
    <section className="ugc-genre-analysis-pane" aria-label="Genre distribution">
      <div className="ugc-genre-panel-head">
        <h2>Genre distribution</h2>
        {hasMore ? (
          <button
            type="button"
            className="ugc-genre-link-toggle"
            onClick={() => setExpanded((open) => !open)}
          >
            {expanded ? 'Show top genres' : `Show all (${rows.length})`}
          </button>
        ) : null}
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
      ) : (
        <ul className={`ugc-genre-dist-list${expanded ? ' is-expanded' : ''}`}>
          {visibleRows.map((row) => {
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
                <div className="ugc-genre-bar is-genre-violet" aria-hidden="true">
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
