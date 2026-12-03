import { LuX } from 'react-icons/lu';
import { formatTimestamp, objectiveLabel, reportTitle } from './helpers';
import { OBJECTIVES } from './constants';

export default function SavedReportsDrawer({
  open,
  onClose,
  history,
  timezone,
  aiBusy,
  onOpen,
  onRefresh,
}) {
  if (!open) return null;

  return (
    <>
      <button type="button" className="ugc-cmp-drawer-backdrop" aria-label="Close saved reports" onClick={onClose} />
      <aside className="ugc-cmp-drawer" role="dialog" aria-modal="true" aria-label="Saved reports">
        <div className="ugc-cmp-drawer-head">
          <div>
            <p className="ugc-cmp-eyebrow">Comparison history</p>
            <h2>Saved reports</h2>
            <p>Opening a saved report never calls OpenAI. Updated analysis is a separate explicit action.</p>
          </div>
          <button type="button" className="ugc-cmp-btn is-ghost" aria-label="Close saved reports panel" onClick={onClose}>
            <LuX size={16} />
          </button>
        </div>
        <div className="ugc-cmp-drawer-body">
          {history.length === 0 ? (
            <div className="ugc-cmp-empty">
              <strong>No saved AI comparisons yet</strong>
              <p>Authorized Generate AI Comparison results will appear here for later review.</p>
            </div>
          ) : (
            <ul>
              {history.map((row) => (
                <li key={row.id} className="ugc-cmp-history-item">
                  <strong>{reportTitle(row)}</strong>
                  <span>
                    {objectiveLabel(row.objective, OBJECTIVES)}
                    {' · '}
                    {formatTimestamp(row.generatedAt, timezone)}
                    {' · '}
                    {row.status}
                    {row.potentiallyOutdated ? ' · outdated' : ' · current'}
                  </span>
                  <span style={{ fontSize: 11 }}>Report id: {row.id}</span>
                  <div className="ugc-cmp-history-actions">
                    <button type="button" className="ugc-cmp-btn" onClick={() => onOpen(row.id)}>
                      Open saved report
                    </button>
                    <button type="button" className="ugc-cmp-btn" disabled={aiBusy} onClick={() => onRefresh(row.id)}>
                      Generate updated analysis
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </aside>
    </>
  );
}
