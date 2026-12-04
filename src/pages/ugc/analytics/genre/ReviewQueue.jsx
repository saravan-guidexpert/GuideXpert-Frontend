import { useEffect, useRef } from 'react';
import { LuClapperboard, LuImage, LuImages, LuYoutube } from 'react-icons/lu';
import { contentIdentity, queueSubtitle, stateLabel } from './constants';
import { creatorLine, previewFrames } from './originalContent';

function FormatMark({ item }) {
  const format = item?.contentType || item?.contentFormat || '';
  const Icon = format === 'carousel' ? LuImages : format === 'image' ? LuImage : item?.platform === 'youtube' ? LuYoutube : LuClapperboard;
  return <Icon size={16} aria-hidden="true" />;
}

function QueueThumb({ item }) {
  const frame = previewFrames(item)[0] || '';
  if (!frame) {
    return (
      <span className="ugc-genre-thumb" aria-hidden="true">
        <FormatMark item={item} />
      </span>
    );
  }
  return (
    <span
      className="ugc-genre-thumb has-preview"
      style={{ backgroundImage: `url("${frame.replace(/"/g, '')}")` }}
      aria-hidden="true"
    />
  );
}

function pillTone(state) {
  const value = String(state || '');
  if (/review|insufficient|unclassified/i.test(value)) return 'is-review';
  if (/verified|classified/i.test(value) && !/unclassified/i.test(value)) return 'is-ok';
  return '';
}

export default function ReviewQueue({
  items,
  source,
  selectedId,
  onSelect,
  loading,
  query,
  onQuery,
  status,
  onStatus,
  platform,
  onPlatform,
  sort,
  onSort,
  tab,
  onTab,
  reviewedCount,
  needsCount,
}) {
  const loaded = source || [];
  const statuses = [...new Set(loaded.map((item) => item?.state).filter(Boolean))].sort();
  const platforms = [...new Set(loaded.map((item) => item?.platform).filter(Boolean))].sort();
  const filtersActive = Boolean(query || status || platform || sort);
  const listRef = useRef(null);

  useEffect(() => {
    const list = listRef.current;
    const node = list?.querySelector('[data-selected="true"]');
    if (!list || !node) return;
    const listRect = list.getBoundingClientRect();
    const nodeRect = node.getBoundingClientRect();
    if (nodeRect.top < listRect.top) list.scrollTop -= listRect.top - nodeRect.top;
    else if (nodeRect.bottom > listRect.bottom) list.scrollTop += nodeRect.bottom - listRect.bottom;
  }, [selectedId, items]);

  return (
    <section className="ugc-genre-queue" aria-label="Content queue">
      <div className="ugc-genre-queue-inner">
        <div className="ugc-genre-queue-head">
          <div className="ugc-genre-queue-title">
            <div>
              <h2>Content queue</h2>
              <p>Human review records</p>
            </div>
            <span className="ugc-genre-queue-count" aria-label="Matching records">
              {loading && loaded.length === 0 ? '…' : items.length}
            </span>
          </div>
          <div className="ugc-review-tabs" role="tablist" aria-label="Queue status">
            <button type="button" role="tab" aria-selected={tab === 'needs'} className={tab === 'needs' ? 'is-selected' : ''} onClick={() => onTab('needs')}>
              Needs review
              <span>{needsCount}</span>
            </button>
            <button type="button" role="tab" aria-selected={tab === 'reviewed'} className={tab === 'reviewed' ? 'is-selected' : ''} onClick={() => onTab('reviewed')}>
              Reviewed
              <span>{reviewedCount}</span>
            </button>
          </div>
          <div className="ugc-review-queue-bar">
            <label className="ugc-genre-queue-filter">
              <span className="ugc-sr">Search loaded posts</span>
              <input
                id="review-queue-search"
                aria-label="Search loaded posts"
                placeholder="Search loaded content"
                value={query}
                onChange={(event) => onQuery(event.target.value)}
              />
            </label>
            <details className="ugc-review-filter">
              <summary>Filters{filtersActive ? ' · on' : ''}</summary>
              <div className="ugc-review-queue-tools">
                <label>
                  Status
                  <select aria-label="Status filter" value={status} onChange={(event) => onStatus(event.target.value)}>
                    <option value="">All statuses</option>
                    {statuses.map((value) => (
                      <option key={value} value={value}>{stateLabel(value)}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Platform
                  <select aria-label="Platform filter" value={platform} onChange={(event) => onPlatform(event.target.value)}>
                    <option value="">All platforms</option>
                    {platforms.map((value) => (
                      <option key={value} value={value}>{value === 'youtube' ? 'YouTube' : 'Instagram'}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Order
                  <select aria-label="Sort loaded records" value={sort} onChange={(event) => onSort(event.target.value)}>
                    <option value="">Loaded order</option>
                    <option value="oldest">Oldest published</option>
                    <option value="newest">Newest published</option>
                  </select>
                </label>
                {filtersActive ? (
                  <button
                    type="button"
                    className="ugc-review-clear"
                    onClick={() => {
                      onQuery('');
                      onStatus('');
                      onPlatform('');
                      onSort('');
                    }}
                  >
                    Clear loaded filters
                  </button>
                ) : (
                  <p className="ugc-genre-meta">These filters search the loaded records only.</p>
                )}
              </div>
            </details>
          </div>
        </div>

        {loading && loaded.length === 0 ? (
          <p className="ugc-genre-empty ugc-genre-queue-empty">Loading stored review records.</p>
        ) : loaded.length === 0 ? (
          <p className="ugc-genre-empty ugc-genre-queue-empty">No stored classifications are waiting for a person. Queued attempts stay in the monitor below.</p>
        ) : items.length === 0 ? (
          <p className="ugc-genre-empty ugc-genre-queue-empty">No loaded records match this filter.</p>
        ) : (
          <ul className="ugc-genre-queue-list" ref={listRef}>
            {items.map((item) => {
              const id = item.classificationId || item.attemptId;
              const active = (selectedId || '') === id;
              const creator = creatorLine(item);
              return (
                <li key={item.attemptId || id}>
                  <button
                    type="button"
                    className={`ugc-genre-queue-item${active ? ' is-selected' : ''}`}
                    data-selected={active ? 'true' : 'false'}
                    aria-current={active ? 'true' : undefined}
                    onClick={() => onSelect(id)}
                  >
                    <QueueThumb item={item} />
                    <span className="ugc-genre-queue-copy">
                      <strong>{contentIdentity(item)}</strong>
                      <span>{creator || queueSubtitle(item)}</span>
                      <span className={`ugc-genre-pill ${pillTone(item.state)}`.trim()}>
                        {stateLabel(item.state)}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        <p className="ugc-genre-meta ugc-review-queue-foot">
          {loaded.length === 0
            ? 'No attempts are loaded.'
            : `Showing ${items.length} of ${loaded.length} loaded attempts. This read returns at most 200.`}
        </p>
      </div>
    </section>
  );
}
