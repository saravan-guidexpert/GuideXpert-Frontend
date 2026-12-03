import { useState } from 'react';
import {
  contentIdentity,
  formatGlyph,
  formatLabel,
  genreName,
  hasInsufficientEvidence,
  stateLabel,
} from './constants';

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

export default function EvidenceInspector({ item, taxonomy }) {
  const [contentOpen, setContentOpen] = useState(false);
  const [techOpen, setTechOpen] = useState(false);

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
  const permalinkOk = /^https:\/\/(www\.)?instagram\.com\//.test(item.permalink || '');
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

  return (
    <section className="ugc-genre-evidence" aria-label="Content evidence">
      <div className="ugc-genre-pane-head">
        <h2>Evidence inspector</h2>
        <span className={`ugc-genre-pill${insufficient ? ' is-review' : ''}`}>{stateLabel(item.state)}</span>
      </div>
      <div className="ugc-genre-pane-body">
        <div className="ugc-genre-identity">
          <span className="ugc-genre-thumb is-lg" aria-hidden="true" title="Format artwork. Preview unavailable.">
            {formatGlyph(item)}
          </span>
          <div>
            <p className="ugc-genre-meta">
              {item.platform === 'youtube' ? 'YouTube' : item.platform === 'instagram' ? 'Instagram' : (item.platform || 'Platform unknown')}
              {' · '}
              {formatLabel(item.contentType || item.contentFormat)}
            </p>
            <h3 className="ugc-genre-content-title">{contentIdentity(item)}</h3>
            <p>{(item.influencers || []).join(', ') || 'Creator not stored'}</p>
            {permalinkOk ? (
              <p><a href={item.permalink} target="_blank" rel="noreferrer">View original post</a></p>
            ) : (
              <p className="ugc-genre-meta">No permitted original-post link is stored.</p>
            )}
          </div>
        </div>

        {insufficient ? (
          <div className="ugc-genre-alert" role="status">
            <strong>Insufficient evidence</strong>
            <p>The stored metadata does not support a reliable genre assignment.</p>
          </div>
        ) : null}

        <div className="ugc-genre-evidence-block">
          <h3>Evidence coverage</h3>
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
        </div>

        <div className="ugc-genre-evidence-block">
          <h3>Stored classification</h3>
          <dl className="ugc-genre-kv-list">
            <FieldRow label="Suggested genre" value={genreName(taxonomy, item.primaryGenre) || 'None'} />
            <FieldRow label="Secondary genre" value={secondary.length ? secondary.join(', ') : 'None'} />
            <FieldRow label="Content intent" value={item.contentIntent || 'None'} />
            <FieldRow
              label="Confidence"
              value={confidence == null ? 'Not reported' : String(confidence)}
            />
            <FieldRow
              label="Confidence indicator"
              value={item.confidenceIndicator ? stateLabel(item.confidenceIndicator) : 'Not stated'}
            />
          </dl>
          <p className="ugc-genre-meta">Confidence below 0.85 is a review signal, not measured accuracy.</p>
          {item.explanation ? (
            <details className="ugc-genre-disclosure">
              <summary>Stored explanation</summary>
              <p>{item.explanation}</p>
            </details>
          ) : null}
        </div>

        <div className="ugc-genre-evidence-block">
          <h3>Content information</h3>
          {!hasContentInfo ? (
            <p className="ugc-genre-meta">Caption, AI title, summary, and related content fields are not stored for this record.</p>
          ) : (
            <>
              <dl className="ugc-genre-kv-list">
                {item.contentTitle ? <FieldRow label="Stored AI title" value={item.contentTitle} /> : null}
                {item.detailedGenre ? <FieldRow label="Detailed genre" value={item.detailedGenre} /> : null}
                {(item.topics || []).length ? <FieldRow label="Topics" value={(item.topics || []).join(', ')} /> : null}
                {(item.languages || []).length || item.language ? (
                  <FieldRow
                    label="Languages"
                    value={(item.languages || []).length ? (item.languages || []).join(', ') : item.language}
                  />
                ) : null}
              </dl>
              {(item.caption || item.contentSummary) ? (
                <details className="ugc-genre-disclosure" open={contentOpen} onToggle={(event) => setContentOpen(event.currentTarget.open)}>
                  <summary>{contentOpen ? 'Hide caption and summary' : 'Show caption and summary'}</summary>
                  {item.caption ? (
                    <div>
                      <h4>Original caption</h4>
                      <p>{item.caption}</p>
                    </div>
                  ) : <p className="ugc-genre-meta">No caption is stored.</p>}
                  {item.contentSummary ? (
                    <div>
                      <h4>Stored summary</h4>
                      <p>{item.contentSummary}</p>
                    </div>
                  ) : <p className="ugc-genre-meta">No summary is stored.</p>}
                </details>
              ) : null}
            </>
          )}
        </div>

        <div className="ugc-genre-evidence-block">
          <h3>Review reason</h3>
          <p>{item.reviewReason || stateLabel(item.state)}</p>
          <details className="ugc-genre-disclosure" open={techOpen} onToggle={(event) => setTechOpen(event.currentTarget.open)}>
            <summary>Technical details</summary>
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
          </details>
        </div>
      </div>
    </section>
  );
}
