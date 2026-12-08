import { useEffect, useRef } from 'react';
import { LuSlidersHorizontal, LuX } from 'react-icons/lu';
import { humanize } from './helpers';

export default function DataFilters({
  open,
  onToggle,
  draft,
  setDraft,
  applied,
  onApply,
  onReset,
  onClearKey,
}) {
  const panelRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    function onDoc(event) {
      if (panelRef.current && !panelRef.current.contains(event.target)) onToggle(false);
    }
    function onKey(event) {
      if (event.key === 'Escape') onToggle(false);
    }
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, onToggle]);

  const chips = [];
  if (applied.platform) chips.push(['platform', humanize(applied.platform)]);
  if (applied.ownership && applied.ownership !== 'associated') chips.push(['ownership', humanize(applied.ownership)]);
  if (applied.format) chips.push(['format', humanize(applied.format)]);
  if (applied.from) chips.push(['from', `From ${applied.from.slice(0, 10)}`]);
  if (applied.to) chips.push(['to', `To ${applied.to.slice(0, 10)}`]);
  if (applied.cutoff) chips.push(['cutoff', `Cutoff ${applied.cutoff.slice(0, 10)}`]);
  if (applied.tz && applied.tz !== 'Asia/Kolkata') chips.push(['tz', applied.tz]);

  return (
    <div className="ugc-cmp-filter-zone">
      <div className="ugc-cmp-pop" ref={panelRef}>
        <button
          type="button"
          className={`ugc-cmp-btn ugc-cmp-filter-trigger${chips.length ? ' is-active' : ''}`}
          aria-label="Filters"
          aria-expanded={open}
          aria-controls="cmp-data-filters"
          onClick={() => onToggle(!open)}
        >
          <LuSlidersHorizontal size={14} aria-hidden="true" />
          Filters
          {chips.length ? <span className="ugc-cmp-filter-count">{chips.length}</span> : null}
        </button>

        {open ? (
          <form id="cmp-data-filters" className="ugc-cmp-pop-panel" onSubmit={onApply} aria-label="Data filters">
            <div className="ugc-cmp-pop-head">
              <div>
                <strong>Analytical filters</strong>
                <p>Applied to the deterministic comparison only. No provider request is made.</p>
              </div>
              <button type="button" className="ugc-cmp-icon-button" aria-label="Close filters" onClick={() => onToggle(false)}>
                <LuX size={16} aria-hidden="true" />
              </button>
            </div>

            <div className="ugc-cmp-filter-group">
              <h3>Content scope</h3>
              <div className="ugc-cmp-filter-grid">
                <label className="ugc-cmp-field">
                  <span>Platform</span>
                  <select value={draft.platform} onChange={(event) => setDraft({ ...draft, platform: event.target.value })}>
                    <option value="">All</option>
                    <option value="instagram">Instagram</option>
                    <option value="youtube">YouTube</option>
                  </select>
                </label>
                <label className="ugc-cmp-field">
                  <span>Ownership</span>
                  <select aria-label="Ownership" value={draft.ownership} onChange={(event) => setDraft({ ...draft, ownership: event.target.value })}>
                    <option value="associated">Associated</option>
                    <option value="owned">Owned</option>
                    <option value="collaborator">Collaborator</option>
                  </select>
                </label>
                <label className="ugc-cmp-field">
                  <span>Format</span>
                  <select value={draft.format} onChange={(event) => setDraft({ ...draft, format: event.target.value })}>
                    <option value="">Any</option>
                    <option value="image">Image</option>
                    <option value="carousel">Carousel</option>
                    <option value="video">Video</option>
                    <option value="reel">Reel</option>
                    <option value="short">Short</option>
                  </select>
                </label>
              </div>
            </div>

            <div className="ugc-cmp-filter-group">
              <h3>Publication period</h3>
              <div className="ugc-cmp-filter-grid">
                <label className="ugc-cmp-field">
                  <span>Published from</span>
                  <input
                    type="date"
                    value={draft.from ? draft.from.slice(0, 10) : ''}
                    onChange={(event) => setDraft({ ...draft, from: event.target.value ? `${event.target.value}T00:00:00.000Z` : '' })}
                  />
                </label>
                <label className="ugc-cmp-field">
                  <span>Published to</span>
                  <input
                    type="date"
                    value={draft.to ? draft.to.slice(0, 10) : ''}
                    onChange={(event) => setDraft({ ...draft, to: event.target.value ? `${event.target.value}T23:59:59.999Z` : '' })}
                  />
                </label>
              </div>
            </div>

            <div className="ugc-cmp-filter-group">
              <h3>Observation scope</h3>
              <div className="ugc-cmp-filter-grid">
                <label className="ugc-cmp-field">
                  <span>Observation cutoff</span>
                  <input
                    type="date"
                    value={draft.cutoff ? draft.cutoff.slice(0, 10) : ''}
                    onChange={(event) => setDraft({ ...draft, cutoff: event.target.value ? `${event.target.value}T23:59:59.999Z` : '' })}
                  />
                </label>
                <label className="ugc-cmp-field">
                  <span>Timezone</span>
                  <input value={draft.tz} onChange={(event) => setDraft({ ...draft, tz: event.target.value })} />
                </label>
              </div>
            </div>

            <div className="ugc-cmp-pop-actions">
              <button type="button" className="ugc-cmp-btn is-ghost" onClick={onReset}>Reset</button>
              <button type="submit" className="ugc-cmp-btn is-primary">Apply filters</button>
            </div>
          </form>
        ) : null}
      </div>

      {chips.length ? (
        <ul className="ugc-cmp-chips" aria-label="Applied filters">
          {chips.map(([key, label]) => (
            <li key={key}>
              <button type="button" onClick={() => onClearKey(key)}>
                {label}
                <LuX size={12} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
