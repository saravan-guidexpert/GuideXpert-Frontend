import { useMemo, useState } from 'react';
import { LuClapperboard, LuImage, LuImages, LuYoutube } from 'react-icons/lu';
import { contentIdentity, queueSubtitle, stateLabel } from './constants';

function FormatMark({ item }) {
  const format = item?.contentType || item?.contentFormat || '';
  const Icon = format === 'carousel' ? LuImages : format === 'image' ? LuImage : item?.platform === 'youtube' ? LuYoutube : LuClapperboard;
  return <Icon size={16} aria-hidden="true" />;
}

function pillTone(state) {
  const value = String(state || '');
  if (/review|insufficient|unclassified/i.test(value)) return 'is-review';
  if (/verified|classified/i.test(value) && !/unclassified/i.test(value)) return 'is-ok';
  return '';
}

export default function ReviewQueue({ items, selectedId, onSelect, loading }) {
  const [statusFilter, setStatusFilter] = useState('');

  const statuses = useMemo(() => {
    const set = new Set();
    (items || []).forEach((item) => {
      if (item?.state) set.add(item.state);
    });
    return [...set].sort();
  }, [items]);

  const visible = useMemo(() => {
    if (!statusFilter) return items || [];
    return (items || []).filter((item) => item.state === statusFilter);
  }, [items, statusFilter]);

  return (
    <section className="ugc-genre-queue" aria-label="Classification queue">
      <div className="ugc-genre-pane-head">
        <div>
          <h2>Review queue</h2>
          <p className="ugc-genre-meta">Local filter over loaded records</p>
        </div>
        <span className="ugc-genre-meta">{loading ? '…' : visible.length}</span>
      </div>
      <div className="ugc-genre-pane-body">
        {!loading && items.length > 0 ? (
          <label className="ugc-genre-field ugc-genre-queue-filter">
            <span className="ugc-sr">Status filter</span>
            <select
              aria-label="Status filter"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
            >
              <option value="">All statuses</option>
              {statuses.map((status) => (
                <option key={status} value={status}>{stateLabel(status)}</option>
              ))}
            </select>
          </label>
        ) : null}

        {loading ? (
          <p className="ugc-genre-empty">Loading stored review records.</p>
        ) : items.length === 0 ? (
          <p className="ugc-genre-empty">The classification queue is empty. No live classification was requested.</p>
        ) : visible.length === 0 ? (
          <p className="ugc-genre-empty">No loaded records match this status filter.</p>
        ) : (
          <ul className="ugc-genre-queue-list">
            {visible.map((item) => {
              const id = item.classificationId || item.attemptId;
              const active = (selectedId || '') === id;
              return (
                <li key={item.attemptId}>
                  <button
                    type="button"
                    className={`ugc-genre-queue-item${active ? ' is-selected' : ''}`}
                    data-selected={active ? 'true' : 'false'}
                    onClick={() => onSelect(id)}
                  >
                    <span className="ugc-genre-thumb" aria-hidden="true" title="Format icon. Stored preview is in the inspector.">
                      <FormatMark item={item} />
                    </span>
                    <span className="ugc-genre-queue-copy">
                      <strong>{contentIdentity(item)}</strong>
                      <span>{queueSubtitle(item)}</span>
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
      </div>
    </section>
  );
}
