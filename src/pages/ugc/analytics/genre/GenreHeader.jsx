import { Link } from 'react-router-dom';
import { LuArrowUpRight } from 'react-icons/lu';

export default function GenreHeader({ mode = 'analytics', recordCount = null }) {
  if (mode === 'review') {
    return (
      <>
        <header className="ugc-genre-review-head">
          <div>
            <p className="ugc-genre-eyebrow">Content intelligence</p>
            <h1>Classification studio<span className="ugc-genre-period">.</span></h1>
            <p>Inspect evidence. Resolve classifications. Maintain content integrity.</p>
          </div>
          <Link className="ugc-genre-btn" to="/ugc/admin/genres">
            Genre analytics <LuArrowUpRight size={14} aria-hidden="true" />
          </Link>
        </header>
        <div className="ugc-genre-review-strip" role="status">
          <p>
            <strong>Stored evidence only</strong>
            <span>Human review does not initiate a live AI request.</span>
          </p>
          {typeof recordCount === 'number' ? (
            <span className="ugc-genre-meta">{recordCount} review record{recordCount === 1 ? '' : 's'}</span>
          ) : null}
        </div>
      </>
    );
  }

  return (
    <header className="ugc-genre-header">
      <div className="ugc-genre-header-copy">
        <p className="ugc-genre-eyebrow">Content intelligence</p>
        <h1>Genre intelligence<span className="ugc-genre-period">.</span></h1>
        <p>Understand content categories, discover creators and review stored classifications.</p>
      </div>
      <Link className="ugc-genre-btn is-primary" to="/ugc/admin/genres/review">
        Open review queue <LuArrowUpRight size={14} aria-hidden="true" />
      </Link>
    </header>
  );
}
