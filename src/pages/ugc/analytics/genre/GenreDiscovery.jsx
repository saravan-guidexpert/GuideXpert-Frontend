import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { LuSearch, LuSlidersHorizontal } from 'react-icons/lu';
import { ADVANCED_FILTER_KEYS, EMPTY_FILTERS } from './constants';
import DiscoveryContentCard, { DiscoverySkeleton } from './DiscoveryContentCard';
import { discoveryPostFromSources } from './discoveryModel';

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
  records,
  loading,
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
          <h2>Creator discovery<span className="ugc-genre-period" aria-hidden="true">.</span></h2>
          <p>Discover creators through their content and stored classifications.</p>
        </div>
        <p className="ugc-discovery-note">Stored-field matching</p>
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

      {loading ? (
        <div className="ugc-discovery-feed" aria-hidden="true">
          <DiscoverySkeleton />
          <DiscoverySkeleton />
        </div>
      ) : null}

      <DiscoveryResults
        discovery={discovery}
        content={content}
        influencers={influencers}
        records={records}
        taxonomy={taxonomy}
        loading={loading}
      />

      <p className="ugc-genre-meta">Stored-field matching only. This is not semantic search. One matching post does not establish overall creator suitability. Missing follower, engagement, or freshness data stays insufficient.</p>
    </section>
  );
}

function DiscoveryResults({ discovery, content, influencers, records, taxonomy, loading }) {
  const storedById = useMemo(() => {
    const map = new Map();
    (records || []).forEach((item) => {
      if (item?.contentId) map.set(String(item.contentId), item);
    });
    return map;
  }, [records]);
  const workspaceById = useMemo(() => {
    const map = new Map();
    (content || []).forEach((row) => {
      if (row?.id) map.set(String(row.id), row);
    });
    return map;
  }, [content]);

  if (loading) return null;

  const accounts = discovery?.success ? (discovery.data.influencers || []) : [];
  const matched = accounts.flatMap((account) => (account.matchedContent || []).map((item) => ({ account, item })));
  const reported = accounts.reduce((sum, account) => sum + (Number(account.matchedPosts) || 0), 0);
  const matchedKeys = new Set(matched.map(({ item }) => `${item.contentId}|${item.format || ''}|${item.permalink?.value || ''}`));
  const sample = (content || []).filter((row) => !matchedKeys.has(`${row.id}|${row.format || ''}|${row.permalink?.value || ''}`));

  return (
    <>
      {discovery?.success ? (
        accounts.length === 0 ? (
          <div className="ugc-discovery-empty" role="status">
            <strong>No matching content</strong>
            <p>No creators matched these stored classification filters. Try adjusting the filters.</p>
          </div>
        ) : (
          <div>
            {matched.length ? (
              <div className="ugc-discovery-results-head">
                <h3>Matching content</h3>
                <p>
                  {reported > matched.length
                    ? `Showing ${matched.length} of ${reported} matched posts returned for these accounts`
                    : `${matched.length} in this response`}
                </p>
              </div>
            ) : null}
            <div className="ugc-discovery-groups">
              {accounts.map((account) => {
                const posts = account.matchedContent || [];
                return (
                  <section key={account.accountId} aria-label={account.displayName || 'Creator'}>
                    <p className="ugc-discovery-account">
                      {account.creatorId ? (
                        <Link to={`/ugc/admin/creators/${account.creatorId}`}>{account.displayName || 'Creator name not stored'}</Link>
                      ) : (
                        account.displayName || 'Creator name not stored'
                      )}
                      {account.platform === 'youtube' ? ' · YouTube' : account.platform === 'instagram' ? ' · Instagram' : ''}
                      {account.matchedPosts != null ? ` · matched posts ${account.matchedPosts}` : ''}
                      {` · fit ${account.fit || 'unavailable'}`}
                      {account.reason ? ` (${account.reason})` : ''}
                      {` · strong fit ${account.strong ? 'yes' : 'no'}`}
                    </p>
                    {(account.matchReasons || []).length ? (
                      <p className="ugc-genre-meta">
                        Reasons: {account.matchReasons.map((reason) => `${reason.kind}=${reason.value}`).join(', ')}
                      </p>
                    ) : null}
                    {posts.length ? (
                      <div className="ugc-discovery-feed" aria-label="Matched posts">
                        {posts.map((item) => (
                          <DiscoveryContentCard
                            key={item.contentId}
                            post={discoveryPostFromSources({
                              source: item,
                              account,
                              stored: storedById.get(String(item.contentId)),
                              workspaceRow: workspaceById.get(String(item.contentId)),
                              taxonomy,
                            })}
                          />
                        ))}
                      </div>
                    ) : (
                      <p className="ugc-genre-meta">No matched posts were returned for this account.</p>
                    )}
                  </section>
                );
              })}
            </div>
          </div>
        )
      ) : discovery ? (
        <div className="ugc-discovery-empty" role="status">
          <strong>Discovery is unavailable</strong>
          <p>Influencer discovery is not available on this API process. No influencer was labeled.</p>
        </div>
      ) : null}

      {sample.length ? (
        <div>
          <div className="ugc-discovery-results-head">
            <h3>Stored content in view</h3>
            <p>{sample.length} in this view</p>
          </div>
          <div className="ugc-discovery-feed" aria-label="Stored content in view">
            {sample.map((row) => (
              <DiscoveryContentCard
                key={`content-${row.id}`}
                post={discoveryPostFromSources({
                  source: { contentId: row.id, platform: row.platform, format: row.format, permalink: row.permalink },
                  account: null,
                  stored: storedById.get(String(row.id)),
                  workspaceRow: row,
                  taxonomy,
                })}
              />
            ))}
          </div>
        </div>
      ) : null}
      {(influencers || []).length ? (
        <p className="ugc-genre-meta">
          Creators in this sample:{' '}
          {influencers.map((row, index) => (
            <span key={`inf-${row.id}`}>
              {index ? ', ' : ''}
              <Link to={`/ugc/admin/creators/${row.id}`}>{row.label}</Link>
            </span>
          ))}
        </p>
      ) : null}
    </>
  );
}
