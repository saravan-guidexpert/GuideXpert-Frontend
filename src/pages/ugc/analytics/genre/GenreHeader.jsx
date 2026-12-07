import { Link } from 'react-router-dom';
import { LuActivity, LuArrowUpRight } from 'react-icons/lu';

export default function GenreHeader({
  mode = 'analytics',
  monitorOpen = false,
  onToggleMonitor,
  monitorStatus = '',
  monitorStatusTone = 'idle',
  monitorTriggerRef = null,
}) {
  if (mode === 'review') {
    return (
      <header className="ugc-genre-review-head">
        <div className="ugc-genre-header-copy">
          <p className="ugc-genre-eyebrow">Content intelligence</p>
          <h1>Human review<span className="ugc-genre-period">.</span></h1>
          <p>Review content, verify genres and approve classifications.</p>
          <p className="ugc-genre-review-note">
            Stored evidence only. Decisions never trigger a live AI request.
          </p>
        </div>
        <div className="ugc-genre-review-head-actions">
          {onToggleMonitor ? (
            <button
              ref={monitorTriggerRef}
              type="button"
              className={`ugc-genre-btn ugc-genre-monitor-btn${monitorOpen ? ' is-monitor-open' : ''}`}
              aria-expanded={monitorOpen}
              aria-controls="ugc-processing-control-center"
              onClick={onToggleMonitor}
            >
              <LuActivity size={14} aria-hidden="true" />
              <span>Processing monitor</span>
              {monitorStatus ? (
                <span className={`ugc-genre-monitor-status is-${monitorStatusTone}`}>
                  {monitorStatus}
                </span>
              ) : null}
            </button>
          ) : null}
          <Link className="ugc-genre-btn" to="/ugc/admin/genres">
            Genre analytics <LuArrowUpRight size={14} aria-hidden="true" />
          </Link>
        </div>
      </header>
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
