import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { LuSearch, LuSlidersHorizontal } from 'react-icons/lu';
import { ADVANCED_FILTER_KEYS, EMPTY_FILTERS } from './constants';
import OriginalLinkActions from '../../OriginalLink.jsx';

function advancedCount(filters) {
  return ADVANCED_FILTER_KEYS.reduce((sum, key) => sum + (filters[key] ? 1 : 0), 0);
}

function chipsFrom(filters) {
  const chips = [];
  if (filters.platform) chips.push({ id: 'platform', label: filters.platform === 'youtube' ? 'YouTube' : 'Instagram' });
  if (filters.genre) chips.push({ id: 'genre', label: `Genre ${filters.genre}` });
  if (filters.evidenceLevel) chips.push({ id: 'evidenceLevel', label: filters.evidenceLevel.replaceAll('_', ' ') });
  if (filters.keyword) chips.push({ id: 'keyword', label: `Search ${filters.keyword}` });
  if (filters.dominantGenre) chips.push({ id: 'dominantGenre', label: `Dominant ${filters.dominantGenre}` });
  if (filters.secondaryGenre) chips.push({ id: 'secondaryGenre', label: `Secondary ${filters.secondaryGenre}` });
  if (filters.topic) chips.push({ id: 'topic', label: `Topic ${filters.topic}` });
  if (filters.contentFormat) chips.push({ id: 'contentFormat', label: `Format ${filters.contentFormat}` });
  if (filters.language) chips.push({ id: 'language', label: `Language ${filters.language}` });
  if (filters.contentIntent) chips.push({ id: 'contentIntent', label: `Intent ${filters.contentIntent}` });
  if (filters.followerMin || filters.followerMax) chips.push({ id: 'followers', label: `Followers ${filters.followerMin || '0'}–${filters.followerMax || '∞'}` });
  if (filters.engagementMin) chips.push({ id: 'engagementMin', label: `Engagement ≥ ${filters.engagementMin}` });
  if (filters.coverageMin) chips.push({ id: 'coverageMin', label: `Coverage ≥ ${filters.coverageMin}` });
  if (filters.freshnessHours) chips.push({ id: 'freshnessHours', label: `Freshness ${filters.freshnessHours}h` });
  return chips;
}

export default function GenreDiscovery({
  filters,
  taxonomy,
  discovery,
  influencers,
  content,
  onApply,
  onReset,
}) {
  const [draft, setDraft] = useState(filters);
  const [advanced, setAdvanced] = useState(false);
  const popRef = useRef(null);
  const extra = advancedCount(draft);
  const chips = useMemo(() => chipsFrom(filters), [filters]);

  useEffect(() => {
    setDraft(filters);
  }, [filters]);

  useEffect(() => {
    if (!advanced) return undefined;
    const root = popRef.current;
    function onPointer(event) {
      if (!root?.contains(event.target)) setAdvanced(false);
    }
    function onKey(event) {
      if (event.key === 'Escape') setAdvanced(false);
    }
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [advanced]);

  function patch(next) {
    setDraft((current) => ({ ...current, ...next }));
  }

  function submit(event) {
    event.preventDefault();
    onApply(draft);
    setAdvanced(false);
  }

  function clearChip(id) {
    const next = { ...filters };
    if (id === 'followers') {
      next.followerMin = '';
      next.followerMax = '';
    } else {
      next[id] = '';
    }
    onApply(next);
  }

  return (
    <section className="ugc-genre-panel ugc-genre-discovery" aria-label="Genre filters">
      <div className="ugc-genre-panel-head">
        <div>
          <h2>Discover by genre</h2>
          <p>Find creators using stored content classifications and supporting evidence. Matching is keyword/exact over stored fields — not semantic search.</p>
        </div>
      </div>

      <form onSubmit={submit}>
        <div className="ugc-genre-toolbar">
          <label className="ugc-genre-search">
            <LuSearch size={15} aria-hidden="true" />
            <span className="ugc-sr">Search keyword or topic</span>
            <input
              aria-label="Keyword"
              name="keyword"
              placeholder="Search keyword or topic"
              value={draft.keyword}
              onChange={(event) => patch({ keyword: event.target.value })}
            />
          </label>

          <label className="ugc-genre-field">
            <span className="ugc-sr">Platform</span>
            <select aria-label="Platform" name="platform" value={draft.platform} onChange={(event) => patch({ platform: event.target.value })}>
              <option value="">Any platform</option>
              <option value="instagram">Instagram</option>
              <option value="youtube">YouTube</option>
            </select>
          </label>

          <label className="ugc-genre-field">
            <span className="ugc-sr">Genre</span>
            <select aria-label="Genre" name="genre" value={draft.genre} onChange={(event) => patch({ genre: event.target.value })}>
              <option value="">Any genre</option>
              {(taxonomy || []).map((genre) => (
                <option key={genre.id} value={genre.id}>{genre.name}</option>
              ))}
            </select>
          </label>

          <label className="ugc-genre-field">
            <span className="ugc-sr">Evidence level</span>
            <select aria-label="Evidence level" name="evidenceLevel" value={draft.evidenceLevel} onChange={(event) => patch({ evidenceLevel: event.target.value })}>
              <option value="">Any evidence</option>
              <option value="metadata_only">Metadata only</option>
              <option value="visual">Visual</option>
              <option value="audio_text">Audio text</option>
              <option value="multimodal">Multimodal</option>
            </select>
          </label>

          <div className="ugc-genre-pop" ref={popRef}>
            <button
              type="button"
              className={`ugc-genre-btn${extra ? ' is-primary' : ''}`}
              aria-expanded={advanced}
              aria-controls="ugc-genre-filter-panel"
              onClick={() => setAdvanced((open) => !open)}
            >
              <LuSlidersHorizontal size={14} aria-hidden="true" />
              More filters{extra ? ` · ${extra}` : ''}
            </button>
            {advanced ? (
              <div id="ugc-genre-filter-panel" className="ugc-genre-pop-panel ugc-genre-filters" role="dialog" aria-label="Advanced filters">
                <div className="ugc-genre-pop-head">
                  <strong>Advanced filters</strong>
                  <button type="button" className="ugc-genre-btn is-ghost" onClick={() => setAdvanced(false)}>Close</button>
                </div>

                <div className="ugc-genre-filter-group">
                  <h3>Content classification</h3>
                  <div className="ugc-genre-filter-grid">
                    <label className="ugc-genre-field">
                      <span>Dominant genre</span>
                      <input aria-label="Dominant genre" value={draft.dominantGenre} onChange={(event) => patch({ dominantGenre: event.target.value })} />
                    </label>
                    <label className="ugc-genre-field">
                      <span>Secondary genre</span>
                      <input aria-label="Secondary genre" value={draft.secondaryGenre} onChange={(event) => patch({ secondaryGenre: event.target.value })} />
                    </label>
                    <label className="ugc-genre-field">
                      <span>Topic</span>
                      <input aria-label="Topic" value={draft.topic} onChange={(event) => patch({ topic: event.target.value })} />
                    </label>
                    <label className="ugc-genre-field">
                      <span>Content format</span>
                      <input aria-label="Content format" value={draft.contentFormat} onChange={(event) => patch({ contentFormat: event.target.value })} />
                    </label>
                    <label className="ugc-genre-field">
                      <span>Language</span>
                      <input aria-label="Language" value={draft.language} onChange={(event) => patch({ language: event.target.value })} />
                    </label>
                    <label className="ugc-genre-field">
                      <span>Content intent</span>
                      <select aria-label="Content intent" value={draft.contentIntent} onChange={(event) => patch({ contentIntent: event.target.value })}>
                        <option value="">Any</option>
                        <option value="educational">educational</option>
                        <option value="entertainment">entertainment</option>
                        <option value="informational">informational</option>
                        <option value="mixed">mixed</option>
                        <option value="unknown">unknown</option>
                      </select>
                    </label>
                  </div>
                </div>

                <div className="ugc-genre-filter-group">
                  <h3>Audience requirements</h3>
                  <div className="ugc-genre-filter-grid">
                    <label className="ugc-genre-field">
                      <span>Minimum followers</span>
                      <input aria-label="Minimum followers" value={draft.followerMin} onChange={(event) => patch({ followerMin: event.target.value })} />
                    </label>
                    <label className="ugc-genre-field">
                      <span>Maximum followers</span>
                      <input aria-label="Maximum followers" value={draft.followerMax} onChange={(event) => patch({ followerMax: event.target.value })} />
                    </label>
                    <label className="ugc-genre-field">
                      <span>Minimum engagement</span>
                      <input aria-label="Minimum engagement" value={draft.engagementMin} onChange={(event) => patch({ engagementMin: event.target.value })} />
                    </label>
                  </div>
                </div>

                <div className="ugc-genre-filter-group">
                  <h3>Evidence and freshness</h3>
                  <div className="ugc-genre-filter-grid">
                    <label className="ugc-genre-field">
                      <span>Minimum coverage</span>
                      <input aria-label="Minimum coverage" value={draft.coverageMin} onChange={(event) => patch({ coverageMin: event.target.value })} />
                    </label>
                    <label className="ugc-genre-field">
                      <span>Freshness hours</span>
                      <input aria-label="Freshness hours" value={draft.freshnessHours} onChange={(event) => patch({ freshnessHours: event.target.value })} />
                    </label>
                  </div>
                </div>

                <div className="ugc-genre-pop-actions">
                  <button type="button" className="ugc-genre-btn" onClick={() => { setDraft({ ...EMPTY_FILTERS }); onReset(); setAdvanced(false); }}>Reset</button>
                  <button type="submit" className="ugc-genre-btn is-primary">Apply filters</button>
                </div>
              </div>
            ) : null}
          </div>

          <button type="submit" className="ugc-genre-btn is-primary">Apply filters</button>
        </div>
      </form>

      {chips.length ? (
        <ul className="ugc-genre-chips" aria-label="Active filters">
          {chips.map((chip) => (
            <li key={chip.id}>
              <button type="button" onClick={() => clearChip(chip.id)}>
                {chip.label} <span aria-hidden="true">×</span>
                <span className="ugc-sr">Remove filter</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      <p className="ugc-genre-meta">One matching post is not a strong fit. Missing follower, engagement, or freshness data stays insufficient.</p>

      {discovery?.success ? (
        (discovery.data.influencers || []).length === 0 ? (
          <p className="ugc-genre-empty">No creators matched these stored classification filters.</p>
        ) : (
          <ul className="ugc-genre-results" aria-label="Discovery results">
            {discovery.data.influencers.map((row) => (
              <li key={row.accountId}>
                <Link to={`/ugc/admin/creators/${row.creatorId}`}>{row.displayName || row.creatorId}</Link>
                <p>
                  {row.platform || 'platform unknown'}
                  {' · '}
                  fit {row.fit || 'unavailable'}
                  {row.reason ? ` (${row.reason})` : ''}
                  {' · '}
                  strong fit {row.strong ? 'yes' : 'no'}
                  {row.matchedPosts != null ? ` · matched posts ${row.matchedPosts}` : ''}
                </p>
                {(row.matchReasons || []).length ? (
                  <p className="ugc-genre-meta">
                    Reasons: {row.matchReasons.map((reason) => `${reason.kind}=${reason.value}`).join(', ')}
                  </p>
                ) : null}
                {(row.matchedContent || []).length ? (
                  <ul className="ugc-genre-matched" aria-label="Matched posts">
                    {row.matchedContent.map((item) => (
                      <li key={item.contentId}>
                        <OriginalLinkActions variant="text" permalink={item.permalink} platform={item.platform} format={item.format} />
                      </li>
                    ))}
                  </ul>
                ) : null}
                <p className="ugc-genre-meta">{row.matchingNote || discovery.data.matchingNote || 'Keyword/exact matching only.'}</p>
              </li>
            ))}
          </ul>
        )
      ) : discovery ? (
        <p className="ugc-genre-empty">Influencer discovery is not available on this API process. No influencer was labeled.</p>
      ) : null}

      {(influencers || []).length || (content || []).length ? (
        <div className="ugc-genre-links" aria-label="Workspace links">
          {(influencers || []).map((row) => (
            <Link key={`inf-${row.id}`} to={`/ugc/admin/creators/${row.id}`}>{row.label}</Link>
          ))}
          {(content || []).map((row) => (
            <span className="ugc-genre-link-item" key={`content-${row.id}`}>
              <Link to={`/ugc/admin/content/${row.id}`}>{row.label}</Link>
              <OriginalLinkActions variant="text" permalink={row.permalink} platform={row.platform} format={row.format} />
            </span>
          ))}
        </div>
      ) : null}
    </section>
  );
}
