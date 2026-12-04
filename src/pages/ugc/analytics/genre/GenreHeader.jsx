import { Link } from 'react-router-dom';
import { LuArrowUpRight } from 'react-icons/lu';

export default function GenreHeader({ mode = 'analytics' }) {
  if (mode === 'review') {
    return (
      <>
        <header className="ugc-genre-review-head">
          <div>
            <p className="ugc-genre-eyebrow">Content intelligence</p>
            <h1>Review inbox<span className="ugc-genre-period">.</span></h1>
            <p>Inspect evidence and resolve content classifications. Stored evidence only. Human review does not initiate a live AI request.</p>
          </div>
          <Link className="ugc-genre-btn" to="/ugc/admin/genres">
            Genre analytics <LuArrowUpRight size={14} aria-hidden="true" />
          </Link>
        </header>
      </>
    );
  }

  return (
    <header className="ugc-genre-header">
      <div className="ugc-genre-header-copy">
        <p className="ugc-genre-eyebrow">Content intelligence</p>
        <h1>Genre intelligence<span className="ugc-genre-period">.</span></h1>
        <p>Explore stored classifications and discover relevant creators.</p>
      </div>
      <Link className="ugc-genre-btn is-primary" to="/ugc/admin/genres/review">
        Open review studio <LuArrowUpRight size={14} aria-hidden="true" />
      </Link>
    </header>
  );
}
