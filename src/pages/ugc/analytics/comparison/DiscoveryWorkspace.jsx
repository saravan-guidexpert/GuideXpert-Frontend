import { useState } from 'react';
import { LuSlidersHorizontal, LuX } from 'react-icons/lu';
import { MAX_SUBJECTS } from './constants';
import { subjectToken } from './helpers';
import OriginalLinkActions from '../../OriginalLink.jsx';

export default function DiscoveryWorkspace({
  draft,
  setDraft,
  discovery,
  discovering,
  onRun,
  subjects,
  onAddSubject,
  onGoCompare,
}) {
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const rows = discovery?.success
    ? (discovery.data?.influencers || discovery.influencers || [])
    : [];
  const atLimit = subjects.length >= MAX_SUBJECTS;

  return (
    <section className="ugc-cmp-panel" aria-label="Discovery workspace" id="cmp-panel-discovery" role="tabpanel">
      <div className="ugc-cmp-panel-head">
        <div>
          <h2>Creator discovery</h2>
          <p>Deterministic stored-classification filters. Discovery never requests AI analysis.</p>
        </div>
      </div>

      <form onSubmit={onRun}>
        <div className="ugc-cmp-discovery-toolbar">
          <label className="ugc-cmp-field">
            <span>Dominant genre</span>
            <input
              aria-label="Discovery dominant genre"
              value={draft.dominantGenre}
              onChange={(event) => setDraft({ ...draft, dominantGenre: event.target.value })}
            />
          </label>
          <label className="ugc-cmp-field">
            <span>Topic</span>
            <input
              aria-label="Discovery topic"
              value={draft.topic}
              onChange={(event) => setDraft({ ...draft, topic: event.target.value })}
            />
          </label>
          <label className="ugc-cmp-field">
            <span>Keyword</span>
            <input
              aria-label="Discovery keyword"
              value={draft.keyword}
              onChange={(event) => setDraft({ ...draft, keyword: event.target.value })}
            />
          </label>
          <label className="ugc-cmp-field">
            <span>Platform</span>
            <select
              aria-label="Discovery platform"
              value={draft.platform}
              onChange={(event) => setDraft({ ...draft, platform: event.target.value })}
            >
              <option value="">Any</option>
              <option value="instagram">Instagram</option>
              <option value="youtube">YouTube</option>
            </select>
          </label>
          <div className="ugc-cmp-pop" style={{ position: 'relative' }}>
            <button
              type="button"
              className="ugc-cmp-btn"
              aria-expanded={advancedOpen}
              onClick={() => setAdvancedOpen((value) => !value)}
            >
              <LuSlidersHorizontal size={14} aria-hidden="true" />
              Advanced filters
            </button>
            {advancedOpen ? (
              <div className="ugc-cmp-pop-panel" style={{ left: 0, right: 'auto' }}>
                <div className="ugc-cmp-pop-head">
                  <strong>Discovery filters</strong>
                  <button type="button" className="ugc-cmp-btn is-ghost" aria-label="Close discovery filters" onClick={() => setAdvancedOpen(false)}>
                    <LuX size={16} />
                  </button>
                </div>
                <div className="ugc-cmp-filter-group">
                  <h3>Content classification</h3>
                  <div className="ugc-cmp-filter-grid">
                    <label className="ugc-cmp-field">
                      <span>Secondary genre</span>
                      <input aria-label="Discovery secondary genre" value={draft.secondaryGenre} onChange={(event) => setDraft({ ...draft, secondaryGenre: event.target.value })} />
                    </label>
                    <label className="ugc-cmp-field">
                      <span>Detailed genre</span>
                      <input aria-label="Discovery detailed genre" value={draft.detailedGenre} onChange={(event) => setDraft({ ...draft, detailedGenre: event.target.value })} />
                    </label>
                    <label className="ugc-cmp-field">
                      <span>Language</span>
                      <input aria-label="Discovery language" value={draft.language} onChange={(event) => setDraft({ ...draft, language: event.target.value })} />
                    </label>
                    <label className="ugc-cmp-field">
                      <span>Content intent</span>
                      <select aria-label="Discovery content intent" value={draft.contentIntent} onChange={(event) => setDraft({ ...draft, contentIntent: event.target.value })}>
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
                <div className="ugc-cmp-filter-group">
                  <h3>Platform and format</h3>
                  <div className="ugc-cmp-filter-grid">
                    <label className="ugc-cmp-field">
                      <span>Content format</span>
                      <input aria-label="Discovery content format" value={draft.contentFormat} onChange={(event) => setDraft({ ...draft, contentFormat: event.target.value })} />
                    </label>
                  </div>
                </div>
                <div className="ugc-cmp-filter-group">
                  <h3>Audience requirements</h3>
                  <div className="ugc-cmp-filter-grid">
                    <label className="ugc-cmp-field">
                      <span>Min followers</span>
                      <input aria-label="Discovery minimum followers" value={draft.followerMin} onChange={(event) => setDraft({ ...draft, followerMin: event.target.value })} />
                    </label>
                    <label className="ugc-cmp-field">
                      <span>Max followers</span>
                      <input aria-label="Discovery maximum followers" value={draft.followerMax} onChange={(event) => setDraft({ ...draft, followerMax: event.target.value })} />
                    </label>
                  </div>
                </div>
              </div>
            ) : null}
          </div>
          <button className="ugc-cmp-btn is-primary" type="submit" disabled={discovering}>
            {discovering ? 'Running…' : 'Run discovery'}
          </button>
        </div>
      </form>

      {!discovery ? (
        <div className="ugc-cmp-empty">
          <strong>Run discovery</strong>
          <p>Match creators from stored classification fields. Results stay local until you add them to the comparison.</p>
        </div>
      ) : null}

      {discovery && !discovery.success ? (
        <p role="status">Discovery is unavailable on this API process.</p>
      ) : null}

      {discovery?.success && rows.length === 0 ? (
        <div className="ugc-cmp-empty" role="status">
          <strong>No matching creators</strong>
          <p>Adjust classification or audience filters and run discovery again.</p>
        </div>
      ) : null}

      {rows.length ? (
        <ul className="ugc-cmp-results-list" aria-label="Discovery results">
          {rows.map((row) => {
            const token = subjectToken('account', row.accountId);
            const selected = subjects.includes(token);
            return (
              <li key={row.accountId}>
                <div>
                  <strong>{row.displayName || row.creatorId}</strong>
                  <span>
                    {row.platform}
                    {row.fit ? ` · fit ${row.fit}` : ''}
                    {row.matchedPosts != null ? ` · matched posts ${row.matchedPosts}` : ''}
                    {(row.matchReasons || []).length
                      ? ` · ${(row.matchReasons || []).map((reason) => `${reason.kind}=${reason.value}`).join(', ')}`
                      : ''}
                  </span>
                  {(row.matchedContent || []).length ? (
                    <ul className="ugc-orig-matches" aria-label="Matched posts">
                      {row.matchedContent.map((item) => (
                        <li key={item.contentId}>
                          <OriginalLinkActions variant="text" permalink={item.permalink} platform={item.platform} format={item.format} />
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    className="ugc-cmp-btn"
                    disabled={selected || atLimit}
                    onClick={() => onAddSubject(token)}
                  >
                    {selected ? 'Selected' : 'Add to comparison'}
                  </button>
                  {selected ? (
                    <button type="button" className="ugc-cmp-btn is-ghost" onClick={onGoCompare}>
                      View compare
                    </button>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      ) : null}
    </section>
  );
}
