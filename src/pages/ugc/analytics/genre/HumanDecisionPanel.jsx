import { useState } from 'react';
import { stateLabel } from './constants';

const ACTIONS = [
  {
    id: 'approve',
    label: 'Approve stored suggestion',
    description: 'Accept the stored classification without changing genres.',
  },
  {
    id: 'correct',
    label: 'Correct classification',
    description: 'Replace the stored genres and optional intelligence fields.',
  },
  {
    id: 'unclassified',
    label: 'Mark unclassified',
    description: 'Record that no assignable genre is supported by the evidence.',
  },
];

function DecisionForm({
  item,
  taxonomy,
  selectedId,
  saving,
  notice,
  onSave,
}) {
  const [action, setAction] = useState('');
  const canSave = Boolean((selectedId || item.classificationId) && action && !saving);

  function handleSubmit(event) {
    event.preventDefault();
    if (!canSave) return;
    onSave(event.currentTarget);
  }

  return (
    <section className="ugc-genre-decision" aria-label="Human decision">
      <div className="ugc-genre-pane-head">
        <h2>Review decision</h2>
      </div>
      <div className="ugc-genre-pane-body">
        <form onSubmit={handleSubmit} aria-label="Human review" className="ugc-genre-decision-form">
          <input type="hidden" name="classificationId" value={selectedId || item.classificationId || ''} />
          <input type="hidden" name="action" value={action} />

          <p className="ugc-genre-current-status">
            Current classification — <strong>{stateLabel(item.state)}</strong>
          </p>

          <div className="ugc-genre-actions" role="radiogroup" aria-label="Review action">
            {ACTIONS.map((option) => (
              <label
                key={option.id}
                className={`ugc-genre-action${action === option.id ? ' is-active' : ''}`}
              >
                <input
                  type="radio"
                  name="reviewActionChoice"
                  value={option.id}
                  checked={action === option.id}
                  onChange={() => setAction(option.id)}
                />
                <span className="ugc-genre-radio" aria-hidden="true" />
                <span>
                  <strong>{option.label}</strong>
                  <em>{option.description}</em>
                </span>
              </label>
            ))}
          </div>

          {!action ? (
            <p className="ugc-genre-meta" style={{ marginTop: 10 }}>Choose a decision before saving.</p>
          ) : null}

          {action === 'correct' ? (
            <div className="ugc-genre-correct-grid">
              <p className="ugc-genre-group-label is-full">Classification</p>
              <label className="ugc-genre-field">
                <span>Primary genre</span>
                <select name="primaryGenre" aria-label="Corrected primary genre" defaultValue="">
                  <option value="">Leave unchanged</option>
                  {(taxonomy || []).map((genre) => (
                    <option key={genre.id} value={genre.id}>{genre.name}</option>
                  ))}
                </select>
              </label>
              <label className="ugc-genre-field">
                <span>Secondary genre</span>
                <select name="secondaryGenres" aria-label="Corrected secondary genres" defaultValue="">
                  <option value="">None</option>
                  {(taxonomy || []).map((genre) => (
                    <option key={genre.id} value={genre.id}>{genre.name}</option>
                  ))}
                </select>
              </label>
              <label className="ugc-genre-field is-full">
                <span>Detailed genre</span>
                <input name="detailedGenre" aria-label="Detailed genre" defaultValue={item.detailedGenre || ''} />
              </label>

              <p className="ugc-genre-group-label is-full">Content intelligence</p>
              <label className="ugc-genre-field is-full">
                <span>AI title</span>
                <input name="contentTitle" aria-label="Content title" defaultValue={item.contentTitle || ''} />
              </label>
              <label className="ugc-genre-field is-full">
                <span>Summary</span>
                <textarea name="contentSummary" aria-label="Content summary" defaultValue={item.contentSummary || ''} rows={3} />
              </label>
              <label className="ugc-genre-field">
                <span>Topics</span>
                <input name="topics" aria-label="Topics" defaultValue={(item.topics || []).join(', ')} />
              </label>
              <label className="ugc-genre-field">
                <span>Content intent</span>
                <select name="contentIntent" aria-label="Review content intent" defaultValue={item.contentIntent || ''}>
                  <option value="">Leave unchanged / clear</option>
                  <option value="educational">educational</option>
                  <option value="entertainment">entertainment</option>
                  <option value="informational">informational</option>
                  <option value="mixed">mixed</option>
                  <option value="unknown">unknown</option>
                </select>
              </label>

              <p className="ugc-genre-group-label is-full">Additional metadata</p>
              <label className="ugc-genre-field">
                <span>Content format</span>
                <input name="contentFormat" aria-label="Review content format" defaultValue={item.contentFormat || ''} />
              </label>
              <label className="ugc-genre-field">
                <span>Languages</span>
                <input name="languages" aria-label="Languages" defaultValue={(item.languages || []).join(', ')} />
              </label>
            </div>
          ) : null}

          <label className="ugc-genre-field ugc-genre-notes">
            <span>Reviewer notes</span>
            <textarea
              name="note"
              aria-label="Review note"
              rows={4}
              placeholder="Add the reason for your decision..."
            />
          </label>

          <div className="ugc-genre-save-bar review-save-area">
            <p className="ugc-genre-meta">
              {canSave
                ? 'Saving writes an audited human review. OpenAI and Gemini are not called.'
                : (action ? 'Ready when the selected classification can be saved.' : 'Select a decision to enable save.')}
            </p>
            <button type="submit" className="ugc-genre-btn is-primary" disabled={!canSave}>
              {saving ? 'Saving…' : 'Save human review'}
            </button>
            {notice ? (
              <p className={`ugc-genre-feedback${/was saved/i.test(notice) ? ' is-ok' : ' is-error'}`}>{notice}</p>
            ) : null}
          </div>
        </form>
      </div>
    </section>
  );
}

export default function HumanDecisionPanel({
  item,
  taxonomy,
  selectedId,
  saving,
  notice,
  onSave,
}) {
  if (!item) {
    return (
      <section className="ugc-genre-decision" aria-label="Human decision">
        <div className="ugc-genre-pane-head">
          <h2>Review decision</h2>
        </div>
        <div className="ugc-genre-pane-body">
          <p className="ugc-genre-empty">No queued classification is selected.</p>
        </div>
      </section>
    );
  }

  return (
    <DecisionForm
      key={item.classificationId || item.attemptId || 'selected'}
      item={item}
      taxonomy={taxonomy}
      selectedId={selectedId}
      saving={saving}
      notice={notice}
      onSave={onSave}
    />
  );
}
