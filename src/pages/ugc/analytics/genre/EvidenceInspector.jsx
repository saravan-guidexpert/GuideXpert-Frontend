import {
  genreName,
  hasInsufficientEvidence,
  stateLabel,
} from './constants';
import OriginalContentPreview from './OriginalContentPreview';
import { hashtagsFromCaption } from './originalContent';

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
    <div className="ugc-review-kv">
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

function Section({ title, hint, children }) {
  return (
    <details className="ugc-review-section">
      <summary>
        <span>{title}</span>
        {hint ? <em>{hint}</em> : null}
      </summary>
      <div className="ugc-review-section-body">{children}</div>
    </details>
  );
}

export default function EvidenceInspector({ item, taxonomy }) {
  if (!item) {
    return (
      <section className="ugc-review-inspector" aria-label="Content evidence">
        <p className="ugc-genre-empty">Select a classification to inspect stored evidence.</p>
      </section>
    );
  }

  const rows = evidenceRows(item);
  const confidence = item.modelConfidence;
  const insufficient = hasInsufficientEvidence(item);
  const secondary = (item.secondaryGenres || []).map((id) => genreName(taxonomy, id) || id).filter(Boolean);
  const genreLabel = genreName(taxonomy, item.primaryGenre) || 'Unclassified';
  const hashtags = (item.hashtags || []).length ? item.hashtags : hashtagsFromCaption(item.caption);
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
    <section className="ugc-review-inspector" aria-label="Content evidence">
      <OriginalContentPreview key={item.classificationId || item.contentId || 'original'} item={item}>
        <div className="ugc-review-classification">
          <p className="ugc-review-label">Stored classification</p>
          <div className="ugc-review-classification-head">
            <strong>{genreLabel}</strong>
            <span className="ugc-genre-pill">{stateLabel(item.state)}</span>
          </div>
          <dl className="ugc-review-inline">
            <div>
              <dt>Confidence</dt>
              <dd>{confidence == null ? 'Not reported' : String(confidence)}</dd>
            </div>
            <div>
              <dt>Evidence</dt>
              <dd>{item.evidenceMode ? stateLabel(item.evidenceMode) : 'Not reported'}</dd>
            </div>
          </dl>
          <ul className="ugc-review-coverage" aria-label="Evidence coverage">
            {rows.map((row) => (
              <li key={row.label} className={`is-${row.state}`}>
                <span className="ugc-review-dot" aria-hidden="true" />
                <strong>{row.label}</strong>
                <em>{stateCopy(row.state)}</em>
              </li>
            ))}
          </ul>
          {insufficient ? (
            <p className="ugc-review-limit" role="status">
              <strong>Insufficient evidence.</strong> The stored metadata does not support a reliable genre assignment.
            </p>
          ) : null}
        </div>
      </OriginalContentPreview>

      <div className="ugc-review-sections">
        <Section title="Evidence details" hint="Coverage and limits">
          <p>A stored thumbnail is a preview. It is not model-analyzed image evidence.</p>
          {item.evidenceMode === 'metadata_only' ? (
            <p>Metadata-only rows do not include image, transcript, or spoken analysis.</p>
          ) : null}
          <p>Confidence below 0.85 is a review signal, not measured accuracy.</p>
          {(item.missingEvidence || []).length ? (
            <p>Missing evidence: {(item.missingEvidence || []).join(', ')}.</p>
          ) : null}
        </Section>

        <Section title="Caption and summary" hint={item.caption ? 'Original caption' : 'Not stored'}>
          {!hasContentInfo ? (
            <p>Caption, AI title, summary, and related content fields are not stored for this record.</p>
          ) : (
            <>
              <h4>Original caption</h4>
              <p className="ugc-review-prose">{item.caption || 'No caption is stored.'}</p>
              <h4>Original hashtags</h4>
              {hashtags.length ? (
                <ul className="ugc-genre-original-tags">
                  {hashtags.map((tag) => <li key={tag}>{tag}</li>)}
                </ul>
              ) : <p>No hashtags are stored.</p>}
              <h4>Stored summary</h4>
              <p className="ugc-review-prose">{item.contentSummary || 'No summary is stored.'}</p>
              {item.contentTitle ? <p>Stored AI title: {item.contentTitle}</p> : null}
            </>
          )}
        </Section>

        <Section title="Classification information" hint="Genres and reasoning">
          <dl className="ugc-review-kvs">
            <FieldRow label="Suggested genre" value={genreName(taxonomy, item.primaryGenre) || 'None'} />
            <FieldRow label="Secondary genre" value={secondary.length ? secondary.join(', ') : 'None'} />
            <FieldRow label="Detailed genre" value={item.detailedGenre || 'None'} />
            <FieldRow label="Content intent" value={item.contentIntent || 'None'} />
            <FieldRow label="Confidence indicator" value={item.confidenceIndicator ? stateLabel(item.confidenceIndicator) : 'Not stated'} />
          </dl>
          <p>{item.explanation || 'No stored explanation.'}</p>
          <p>{item.reviewReason || 'No review reason is stored.'}</p>
        </Section>

        <Section title="Technical details" hint="Identifiers">
          <dl className="ugc-review-kvs">
            <FieldRow label="Evidence mode" value={stateLabel(item.evidenceMode || 'not stored')} />
            <FieldRow label="Classification status" value={stateLabel(item.state)} />
            <FieldRow label="Provider content id" value={item.platformContentId || 'Not stored'} />
            <FieldRow label="Classification id" value={item.classificationId || 'Not stored'} />
            <FieldRow label="Content id" value={item.contentId || 'Not stored'} />
          </dl>
        </Section>
      </div>
    </section>
  );
}
