import { useState } from 'react';
import {
  genreName,
  hasInsufficientEvidence,
  stateLabel,
} from './constants';
import OriginalContentPreview from './OriginalContentPreview';

function evidenceRows(item) {
  const coverage = item?.evidenceCoverage || {};
  const missing = new Set(item?.missingEvidence || []);
  return [
    {
      label: 'Metadata',
      state: coverage.caption === true || item?.evidenceMode === 'metadata_only' || item?.caption
        ? 'available'
        : (missing.has('metadata') ? 'missing' : 'unknown'),
    },
    {
      label: 'Transcript',
      state: coverage.transcript === true
        ? 'available'
        : (missing.has('transcript') || coverage.transcript === false ? 'missing' : 'unknown'),
    },
    {
      label: 'Image evidence',
      state: coverage.frames === true || coverage.slides === true
        ? 'available'
        : ((missing.has('image') || missing.has('frames') || missing.has('slides') || coverage.frames === false) ? 'missing' : 'unknown'),
    },
    {
      label: 'Spoken content',
      state: coverage.audio === true
        ? 'available'
        : (missing.has('audio') || missing.has('spoken') || coverage.audio === false ? 'missing' : 'unknown'),
    },
  ];
}

function stateCopy(state) {
  if (state === 'available') return 'Available';
  if (state === 'missing') return 'Missing';
  return 'Not reported';
}

function FieldRow({ label, value }) {
  return (
    <div className="ugc-genre-kv">
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

const TABS = [
  ['evidence', 'Evidence'],
  ['caption', 'Caption & summary'],
  ['classification', 'Classification'],
  ['technical', 'Technical details'],
];

export default function EvidenceInspector({ item, taxonomy }) {
  const [tabState, setTabState] = useState({ id: '', tab: 'evidence' });
  const tab = tabState.id === (item?.classificationId || '') ? tabState.tab : 'evidence';
  function selectTab(next) {
    setTabState({ id: item?.classificationId || '', tab: next });
  }

  if (!item) {
    return (
      <section className="ugc-genre-evidence" aria-label="Content evidence">
        <div className="ugc-genre-pane-head">
          <h2>Evidence inspector</h2>
        </div>
        <div className="ugc-genre-pane-body">
          <p className="ugc-genre-empty">Select a classification to inspect stored evidence.</p>
        </div>
      </section>
    );
  }

  const rows = evidenceRows(item);
  const confidence = item.modelConfidence;
  const insufficient = hasInsufficientEvidence(item);
  const secondary = (item.secondaryGenres || []).map((id) => genreName(taxonomy, id) || id).filter(Boolean);
  const hasContentInfo = Boolean(
    item.caption
    || item.contentTitle
    || item.contentSummary
    || item.detailedGenre
    || (item.topics || []).length
    || (item.languages || []).length
    || item.language,
  );

  const genreLabel = genreName(taxonomy, item.primaryGenre) || 'Unclassified';

  return (
    <section className="ugc-genre-evidence" aria-label="Content evidence">
      <div className="ugc-genre-pane-body">
        <OriginalContentPreview key={item.classificationId || item.contentId || 'original'} item={item} />

        <div className="ugc-review-spotlight">
          <p>Stored classification</p>
          <strong>{genreLabel}</strong>
          <dl>
            <div>
              <dt>Current status</dt>
              <dd>{stateLabel(item.state)}</dd>
            </div>
            <div>
              <dt>Confidence</dt>
              <dd>{confidence == null ? 'Not reported' : String(confidence)}</dd>
            </div>
            <div>
              <dt>Evidence</dt>
              <dd>{item.evidenceMode ? stateLabel(item.evidenceMode) : 'Not reported'}</dd>
            </div>
          </dl>
          <p className="ugc-genre-meta">Confidence below 0.85 is a review signal, not measured accuracy.</p>
        </div>

        {insufficient ? (
          <div className="ugc-genre-alert" role="status">
            <strong>Insufficient evidence</strong>
            <p>The stored metadata does not support a reliable genre assignment.</p>
          </div>
        ) : null}

        <div className="ugc-review-tablist" role="tablist" aria-label="Stored evidence">
          {TABS.map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              id={`review-tab-${id}`}
              aria-selected={tab === id}
              aria-controls={`review-panel-${id}`}
              className={tab === id ? 'is-selected' : ''}
              onClick={() => selectTab(id)}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === 'evidence' ? (
          <div role="tabpanel" id="review-panel-evidence" aria-labelledby="review-tab-evidence" className="ugc-genre-evidence-block">
            <h3>Evidence availability</h3>
            <div className="ugc-genre-evidence-grid">
              {rows.map((row) => (
                <article key={row.label} className={`is-${row.state}`}>
                  <span className="ugc-genre-dot" aria-hidden="true" />
                  <div>
                    <strong>{row.label}</strong>
                    <em>{stateCopy(row.state)}</em>
                  </div>
                </article>
              ))}
            </div>
            {item.evidenceMode === 'metadata_only' ? (
              <p className="ugc-genre-meta">Metadata-only rows do not include image, transcript, or spoken analysis.</p>
            ) : null}
            <p className="ugc-genre-meta">A stored thumbnail is a preview. It is not model-analyzed image evidence.</p>
          </div>
        ) : null}

        {tab === 'caption' ? (
          <div role="tabpanel" id="review-panel-caption" aria-labelledby="review-tab-caption" className="ugc-genre-evidence-block">
            {!hasContentInfo ? (
              <p className="ugc-genre-meta">Caption, AI title, summary, and related content fields are not stored for this record.</p>
            ) : (
              <>
                <h3>Original caption</h3>
                <p>{item.caption || 'No caption is stored.'}</p>
                <h3>Stored summary</h3>
                <p>{item.contentSummary || 'No summary is stored.'}</p>
                {item.contentTitle ? <p className="ugc-genre-meta">Stored AI title: {item.contentTitle}</p> : null}
              </>
            )}
          </div>
        ) : null}

        {tab === 'classification' ? (
          <div role="tabpanel" id="review-panel-classification" aria-labelledby="review-tab-classification" className="ugc-genre-evidence-block">
            <h3>Stored classification</h3>
            <dl className="ugc-genre-kv-list">
              <FieldRow label="Suggested genre" value={genreName(taxonomy, item.primaryGenre) || 'None'} />
              <FieldRow label="Secondary genre" value={secondary.length ? secondary.join(', ') : 'None'} />
              <FieldRow label="Detailed genre" value={item.detailedGenre || 'None'} />
              <FieldRow label="Content intent" value={item.contentIntent || 'None'} />
              <FieldRow label="Confidence" value={confidence == null ? 'Not reported' : String(confidence)} />
              <FieldRow label="Confidence indicator" value={item.confidenceIndicator ? stateLabel(item.confidenceIndicator) : 'Not stated'} />
            </dl>
            {item.explanation ? <p>{item.explanation}</p> : <p className="ugc-genre-meta">No stored explanation.</p>}
            <p>{item.reviewReason || 'No review reason is stored.'}</p>
          </div>
        ) : null}

        {tab === 'technical' ? (
          <div role="tabpanel" id="review-panel-technical" aria-labelledby="review-tab-technical" className="ugc-genre-evidence-block">
            <h3>Technical details</h3>
            <dl className="ugc-genre-kv-list">
              <FieldRow label="Evidence mode" value={stateLabel(item.evidenceMode || 'not stored')} />
              <FieldRow label="Classification status" value={stateLabel(item.state)} />
              <FieldRow label="Provider content id" value={item.platformContentId || 'Not stored'} />
              <FieldRow label="Classification id" value={item.classificationId || 'Not stored'} />
              <FieldRow label="Content id" value={item.contentId || 'Not stored'} />
              {(item.missingEvidence || []).length ? (
                <FieldRow label="Missing evidence list" value={(item.missingEvidence || []).join(', ')} />
              ) : null}
            </dl>
          </div>
        ) : null}
      </div>
    </section>
  );
}
