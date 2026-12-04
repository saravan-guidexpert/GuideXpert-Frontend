import { useEffect, useRef, useState } from 'react';
import { contentIdentity } from './constants';

const FORMATS = ['image', 'carousel', 'video', 'reel', 'unknown'];
const INTENTS = ['educational', 'entertainment', 'informational', 'mixed', 'unknown'];

function DecisionForm({
  item,
  taxonomy,
  selectedId,
  saving,
  onSave,
  autoAdvance,
  onAutoAdvance,
  onSkip,
  onDraftChange,
  correctToken,
  sessionCount,
  remaining,
  skippedOnly,
  onRevisitSkipped,
}) {
  const [correctOpen, setCorrectOpen] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const [correctError, setCorrectError] = useState('');
  const [dirty, setDirty] = useState(false);
  const pending = useRef(false);
  const dialogRef = useRef(null);
  const seenToken = useRef(0);
  const closeRef = useRef(() => {});
  const id = selectedId || item.classificationId || '';
  const primaryStored = (taxonomy || []).some((genre) => genre.id === item.primaryGenre) ? item.primaryGenre : '';
  const secondaryStored = (item.secondaryGenres || []).find((genreId) => (taxonomy || []).some((genre) => genre.id === genreId)) || '';

  useEffect(() => {
    onDraftChange?.(dirty && correctOpen);
  }, [dirty, correctOpen, onDraftChange]);

  useEffect(() => {
    if (!correctToken || correctToken === seenToken.current) return;
    seenToken.current = correctToken;
    setCorrectOpen(true);
    setCorrectError('');
  }, [correctToken]);

  function requestClose() {
    if (dirty && !window.confirm('Discard this correction draft? It will not be saved.')) return;
    setCorrectOpen(false);
    setDirty(false);
    setCorrectError('');
    onDraftChange?.(false);
  }
  closeRef.current = requestClose;

  useEffect(() => {
    if (!correctOpen) return undefined;
    const field = dialogRef.current?.querySelector('select, input, textarea, button');
    field?.focus();
    function onKey(event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        closeRef.current();
      }
      if (event.key !== 'Tab' || !dialogRef.current) return;
      const nodes = [...dialogRef.current.querySelectorAll('button, input, select, textarea')].filter((node) => !node.disabled);
      if (!nodes.length) return;
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [correctOpen]);

  async function saveAction(action) {
    if (pending.current || saving || !id) return null;
    const form = document.getElementById('human-review-form');
    if (!form) return null;
    const data = new FormData(form);
    data.set('action', action);
    if (action === 'correct' && !data.get('primaryGenre')) {
      setCorrectError('Choose a primary genre from the taxonomy before saving.');
      setCorrectOpen(true);
      return null;
    }
    pending.current = true;
    try {
      const result = await onSave(data);
      if (result?.success) {
        setCorrectOpen(false);
        setDirty(false);
        setCorrectError('');
        onDraftChange?.(false);
      } else if (action === 'correct') {
        setCorrectOpen(true);
      }
      return result;
    } finally {
      pending.current = false;
    }
  }

  function handleSubmit(event) {
    event.preventDefault();
    const action = event.nativeEvent.submitter?.value || 'approve';
    saveAction(action);
  }

  return (
    <form id="human-review-form" onSubmit={handleSubmit} aria-label="Human review" className="ugc-review-dock">
      <input type="hidden" name="classificationId" value={id} />
      {correctOpen ? (
        <div className="ugc-review-dialog-backdrop">
          <div
            ref={dialogRef}
            className="ugc-review-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="review-correct-title"
          >
            <p className="ugc-genre-eyebrow">Correct classification</p>
            <h2 id="review-correct-title">Correct genre</h2>
            <p className="ugc-genre-meta">{contentIdentity(item)}</p>
            <div className="ugc-genre-correct-grid">
              <label className="ugc-genre-field is-full">
                <span>Primary genre</span>
                <select
                  name="primaryGenre"
                  aria-label="Corrected primary genre"
                  defaultValue={primaryStored}
                  onChange={() => { setDirty(true); setCorrectError(''); }}
                >
                  <option value="">Choose a primary genre</option>
                  {(taxonomy || []).filter((genre) => genre.id !== 'unclassified').map((genre) => (
                    <option key={genre.id} value={genre.id}>{genre.name}</option>
                  ))}
                </select>
              </label>
              <label className="ugc-genre-field is-full">
                <span>Secondary genre</span>
                <select name="secondaryGenres" aria-label="Corrected secondary genres" defaultValue={secondaryStored} onChange={() => setDirty(true)}>
                  <option value="">None</option>
                  {(taxonomy || []).filter((genre) => genre.id !== 'unclassified').map((genre) => (
                    <option key={genre.id} value={genre.id}>{genre.name}</option>
                  ))}
                </select>
              </label>
              <label className="ugc-genre-field is-full">
                <span>Detailed genre</span>
                <input name="detailedGenre" aria-label="Detailed genre" defaultValue={item.detailedGenre || ''} onChange={() => setDirty(true)} />
              </label>
              <label className="ugc-genre-field is-full">
                <span>Content intent</span>
                <select name="contentIntent" aria-label="Review content intent" defaultValue={INTENTS.includes(item.contentIntent) ? item.contentIntent : ''} onChange={() => setDirty(true)}>
                  <option value="">Clear intent</option>
                  {INTENTS.map((intent) => <option key={intent} value={intent}>{intent}</option>)}
                </select>
              </label>
              <label className="ugc-genre-field is-full">
                <span>AI title</span>
                <input name="contentTitle" aria-label="Content title" defaultValue={item.contentTitle || ''} onChange={() => setDirty(true)} />
              </label>
              <label className="ugc-genre-field is-full">
                <span>Summary</span>
                <textarea name="contentSummary" aria-label="Content summary" defaultValue={item.contentSummary || ''} rows={3} onChange={() => setDirty(true)} />
              </label>
              <label className="ugc-genre-field">
                <span>Topics</span>
                <input name="topics" aria-label="Topics" defaultValue={(item.topics || []).join(', ')} onChange={() => setDirty(true)} />
              </label>
              <label className="ugc-genre-field">
                <span>Languages</span>
                <input name="languages" aria-label="Languages" defaultValue={(item.languages || []).join(', ')} onChange={() => setDirty(true)} />
              </label>
              <label className="ugc-genre-field is-full">
                <span>Content format</span>
                <select name="contentFormat" aria-label="Review content format" defaultValue={FORMATS.includes(item.contentFormat) ? item.contentFormat : ''} onChange={() => setDirty(true)}>
                  <option value="">Clear format</option>
                  {FORMATS.map((format) => <option key={format} value={format}>{format}</option>)}
                </select>
              </label>
            </div>
            {correctError ? <p className="ugc-genre-feedback is-error" role="alert">{correctError}</p> : null}
            <div className="ugc-review-dialog-actions">
              <button type="button" className="ugc-genre-btn" onClick={requestClose}>Cancel</button>
              <button type="button" className="ugc-genre-btn is-primary" disabled={saving || !id} onClick={() => saveAction('correct')}>
                {saving ? 'Saving…' : (autoAdvance ? 'Save correction & next' : 'Save correction')}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      <div className="ugc-review-dock-main">
        <div className="ugc-review-dock-left">
          <label className="ugc-review-switch">
            <input
              type="checkbox"
              role="switch"
              checked={autoAdvance}
              onChange={(event) => onAutoAdvance(event.target.checked)}
            />
            <span className="ugc-review-switch-track" aria-hidden="true" />
            <span>Auto-advance after successful review</span>
          </label>
          <p className="ugc-genre-meta ugc-review-session">
            {sessionCount} reviewed this session
            <span>{remaining} remaining in the loaded queue</span>
          </p>
          <div className="ugc-review-dock-aux">
            <button type="button" className="ugc-review-notes-toggle" aria-expanded={notesOpen} onClick={() => setNotesOpen((open) => !open)}>
              {notesOpen ? 'Hide reviewer notes' : '+ Reviewer notes'}
            </button>
            <details className="ugc-review-keys">
              <summary>Keyboard shortcuts</summary>
              <p>J next, K previous, E correct, S skip, / search. Shortcuts do not approve a record.</p>
            </details>
          </div>
        </div>
        <div className="ugc-review-actions">
          <button type="button" className="ugc-genre-btn is-quiet" onClick={onSkip} disabled={saving}>Skip</button>
          <button type="button" className="ugc-genre-btn" disabled={saving || !id || item.locked} onClick={() => saveAction('unclassified')}>Mark unclassified</button>
          <button type="button" className="ugc-genre-btn is-accent" onClick={() => { setCorrectError(''); setCorrectOpen(true); }} disabled={saving || !id || item.locked}>Correct genre</button>
          <button type="button" className="ugc-genre-btn is-primary" disabled={saving || !id || item.locked} onClick={() => saveAction('approve')}>
            {saving ? 'Saving…' : (autoAdvance ? 'Approve & next' : 'Approve')}
          </button>
        </div>
      </div>
      <label className="ugc-review-notes" hidden={!notesOpen}>
        <span>Reviewer notes</span>
        <textarea
          name="note"
          aria-label="Review note"
          rows={2}
          maxLength={300}
          placeholder="Add the reason for your decision"
        />
      </label>
      {!id ? <p className="ugc-genre-meta">This loaded record has no classification id, so a review cannot be saved.</p> : null}
      {item.locked ? <p className="ugc-genre-meta">A previous human review locked this record. Saving another decision would overwrite it, so the write actions stay off.</p> : null}
      {skippedOnly ? (
        <p className="ugc-genre-meta">
          Only skipped records remain in this loaded filter. Skipping does not change the stored review.
          <button type="button" className="ugc-review-clear" onClick={onRevisitSkipped}>Revisit skipped records</button>
        </p>
      ) : null}
    </form>
  );
}

export default function HumanDecisionPanel(props) {
  if (!props.item) {
    return (
      <div className="ugc-review-dock" aria-label="Human decision">
        <p className="ugc-genre-empty">No queued classification is selected.</p>
      </div>
    );
  }

  return (
    <DecisionForm
      key={props.item.classificationId || props.item.attemptId || 'selected'}
      {...props}
    />
  );
}
