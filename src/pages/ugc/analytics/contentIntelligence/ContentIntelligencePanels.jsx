import { useId, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  LuChevronDown,
  LuCircleCheck,
  LuCircleHelp,
  LuMinus,
  LuScanSearch,
  LuSparkles,
  LuTriangleAlert,
} from 'react-icons/lu';
import { formatTimestamp } from '../format';
import { hashtagsFromCaption } from '../genre/originalContent';
import {
  EVIDENCE_STATE_LABEL,
  classificationLanguages,
  classificationPresent,
  confidenceModel,
  detectClassificationConflict,
  evidenceLimitations,
  evidenceModeLabel,
  evidenceRows,
  humanize,
  originalCaptionText,
  otherEvidenceTypes,
  reviewStatusLabel,
  unavailableClassificationCopy,
} from './contentModel';

const REVIEW_PATH = '/ugc/admin/genres/review';
const SUMMARY_CLAMP = 360;
const KEYWORD_PREVIEW = 10;

function PanelHead({ icon: Icon, title, subtitle, aside }) {
  return (
    <header className="cx-panel-head">
      <div>
        <h2 className="cx-heading">
          {Icon ? <Icon size={16} aria-hidden="true" className="cx-heading-icon" /> : null}
          {title}
        </h2>
        {subtitle ? <p className="cx-subtle">{subtitle}</p> : null}
      </div>
      {aside ? <span className="cx-panel-aside">{aside}</span> : null}
    </header>
  );
}

function Summary({ text }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const long = text.length > SUMMARY_CLAMP;
  return (
    <div>
      <p id={id} className={`cx-prose${long && !open ? ' is-clamped' : ''}`}>{text}</p>
      {long ? (
        <button type="button" className="cx-link-button" aria-expanded={open} aria-controls={id} onClick={() => setOpen((value) => !value)}>
          {open ? 'Show less' : 'Read full summary'}
        </button>
      ) : null}
    </div>
  );
}

function Keywords({ items }) {
  const [all, setAll] = useState(false);
  const shown = all ? items : items.slice(0, KEYWORD_PREVIEW);
  return (
    <div>
      <ul className="cx-tags is-quiet">
        {shown.map((item) => <li key={item}>{item}</li>)}
      </ul>
      {items.length > KEYWORD_PREVIEW ? (
        <button type="button" className="cx-link-button" aria-expanded={all} onClick={() => setAll((value) => !value)}>
          {all ? 'Show fewer keywords' : `Show all ${items.length} keywords`}
        </button>
      ) : null}
    </div>
  );
}

function Field({ label, children, large = false, className = '' }) {
  return (
    <div className={`cx-field ${className}`.trim()}>
      <dt>{label}</dt>
      <dd className={large ? 'is-large' : undefined}>{children}</dd>
    </div>
  );
}

function ConflictNotice({ conflict }) {
  const label = conflict.genres.length === 1 ? 'secondary genre' : 'secondary genres';
  return (
    <div className="cx-notice" role="note">
      <LuTriangleAlert size={16} aria-hidden="true" />
      <div>
        <strong>Stored fields and explanation disagree</strong>
        <p>
          The structured fields list {label} {conflict.genres.map((genre) => `\u201c${genre}\u201d`).join(', ')}. The stored explanation says:
          {' '}<q>{conflict.statement}</q> Both are shown exactly as stored and nothing was changed.
        </p>
        <Link to={REVIEW_PATH}>Open genre review</Link>
      </div>
    </div>
  );
}

export function IntelligencePanel({ classification }) {
  if (!classificationPresent(classification)) {
    return (
      <section className="cx-panel cx-intelligence" aria-label="AI classification">
        <PanelHead icon={LuSparkles} title="AI classification" subtitle="Stored AI classification" />
        <p className="cx-empty">{unavailableClassificationCopy(classification)}</p>
      </section>
    );
  }

  const secondary = (classification.secondaryGenres || []).filter(Boolean);
  const languages = classificationLanguages(classification);
  const topics = (classification.topics || []).filter(Boolean);
  const keywords = (classification.keywords || []).filter(Boolean);
  const observations = (classification.keyTakeaways || []).filter(Boolean);
  const conflict = detectClassificationConflict(classification);

  return (
    <section className="cx-panel cx-intelligence" aria-label="AI classification">
      <PanelHead
        icon={LuSparkles}
        title="AI classification"
        subtitle="What this content is about, from the stored AI classification."
        aside={classification.version ? `Version ${classification.version}` : null}
      />

      <div className="cx-block">
        <h3 className="cx-kicker">Summary</h3>
        {classification.contentSummary
          ? <Summary text={classification.contentSummary} />
          : <p className="cx-muted-text">No AI summary is stored for this content.</p>}
      </div>

      <div className="cx-block">
        <h3 className="cx-kicker">Genre hierarchy</h3>
        <dl className="cx-fields is-genres">
          <Field label="Primary genre" large>{humanize(classification.primaryGenre)}</Field>
          <Field label={secondary.length > 1 ? 'Secondary genres' : 'Secondary genre'} large>
            {secondary.length ? secondary.map((genre) => humanize(genre)).join(', ') : <span className="cx-none">None stored</span>}
          </Field>
          <Field label="Subgenre" large>{classification.subgenre ? humanize(classification.subgenre) : <span className="cx-none">Not stated</span>}</Field>
          <Field label="Detailed genre" large>{classification.detailedGenre ? humanize(classification.detailedGenre) : <span className="cx-none">Not stated</span>}</Field>
        </dl>
        {conflict ? <ConflictNotice conflict={conflict} /> : null}
      </div>

      <div className="cx-block">
        <dl className="cx-fields is-meta">
          <Field label="Content intent">{classification.contentIntent ? humanize(classification.contentIntent) : <span className="cx-none">Not stated</span>}</Field>
          <Field label="Content format">{classification.contentFormat ? humanize(classification.contentFormat) : <span className="cx-none">Not stated</span>}</Field>
          <Field label="Languages">{languages.length ? languages.join(', ') : <span className="cx-none">Not identified</span>}</Field>
        </dl>
      </div>

      {topics.length || keywords.length ? (
        <div className="cx-block">
          {topics.length ? (
            <>
              <h3 className="cx-kicker">Topics</h3>
              <ul className="cx-tags">{topics.map((topic) => <li key={topic}>{topic}</li>)}</ul>
            </>
          ) : null}
          {keywords.length ? (
            <div className={topics.length ? 'cx-gap-top' : undefined}>
              <h3 className="cx-kicker">Keywords</h3>
              <Keywords items={keywords} />
            </div>
          ) : null}
        </div>
      ) : null}

      {observations.length ? (
        <div className="cx-block">
          <h3 className="cx-kicker">Classification observations</h3>
          <ul className="cx-observations">
            {observations.map((item) => <li key={item}>{item}</li>)}
          </ul>
        </div>
      ) : null}

      <details className="cx-disclosure">
        <summary>
          <span>Classification reasoning</span>
          <LuChevronDown size={15} aria-hidden="true" />
        </summary>
        <div className="cx-disclosure-body">
          <p className="cx-prose">{classification.explanation || 'No explanation is stored.'}</p>
          <p className="cx-help">Stored with the classification. Any uncertainty it records is kept as written.</p>
        </div>
      </details>
    </section>
  );
}

const STATE_ICON = {
  available: LuCircleCheck,
  missing: LuTriangleAlert,
  not_supplied: LuMinus,
  not_applicable: LuMinus,
  unknown: LuCircleHelp,
};

function EvidenceRow({ row }) {
  const Icon = STATE_ICON[row.state] || LuCircleHelp;
  return (
    <li className={`cx-evidence is-${row.state}`}>
      <Icon size={15} aria-hidden="true" />
      <span className="cx-evidence-label">{row.label}</span>
      <span className="cx-evidence-state">
        {EVIDENCE_STATE_LABEL[row.state]}
        {row.detail ? <em>{row.detail}</em> : null}
      </span>
    </li>
  );
}

export function EvidenceInspector({ detail, timezone }) {
  const { classification, content } = detail;
  if (!classificationPresent(classification)) return null;

  const caption = originalCaptionText(detail);
  const rows = evidenceRows({
    classification,
    format: content.format,
    platform: content.platform,
    hashtagCount: hashtagsFromCaption(caption).length,
  });
  const limitations = evidenceLimitations({ classification, rows, format: content.format, platform: content.platform });
  const confidence = confidenceModel(classification);
  const note = classification.evidenceCoverage?.note;
  const other = otherEvidenceTypes(classification);
  const needsReview = classification.reviewStatus === 'unreviewed' || classification.status === 'review_required' || classification.reviewRequired === true;

  return (
    <section className="cx-panel cx-evidence-panel" aria-label="Evidence inspector">
      <PanelHead icon={LuScanSearch} title="Evidence inspector" subtitle="What supported the stored classification." />

      <div className="cx-block">
        <h3 className="cx-kicker">Confidence</h3>
        {confidence.state === 'present' ? (
          <div className="cx-confidence">
            <div>
              <span className="cx-confidence-label">Model-reported confidence</span>
              <strong className="cx-confidence-value">{confidence.label}</strong>
            </div>
            <span className="cx-meter" aria-hidden="true">
              {Array.from({ length: confidence.max }, (_, index) => <i key={index} className={index < confidence.level ? 'is-on' : ''} />)}
            </span>
            <span className="cx-pill is-intelligence" title={confidence.help}>{confidence.meaning}</span>
          </div>
        ) : (
          <p className="cx-muted-text">Model-reported confidence: {confidence.label}.</p>
        )}
        <p className="cx-help">{confidence.help}</p>
      </div>

      <div className="cx-block">
        <div className="cx-row-between">
          <h3 className="cx-kicker">Evidence supplied</h3>
          <span className="cx-pill" title="Evidence level recorded with the classification">{evidenceModeLabel(classification.evidenceLevel)}</span>
        </div>
        <ul className="cx-evidence-list">
          {rows.map((row) => <EvidenceRow key={row.key} row={row} />)}
        </ul>
        {other.length ? <p className="cx-help">Other recorded evidence: {other.join(', ')}.</p> : null}
        {classification.evidenceCoverage == null ? <p className="cx-help">No coverage record is stored on this classification, so coverage is shown as unknown.</p> : null}
        {note ? <p className="cx-note-quote"><span>Recorded note</span>{note}</p> : null}
      </div>

      <div className="cx-block">
        <h3 className="cx-kicker">Limitations</h3>
        {limitations.length ? (
          <ul className="cx-limits">
            {limitations.map((item) => <li key={item}>{item}</li>)}
          </ul>
        ) : <p className="cx-muted-text">No evidence limitations are recorded.</p>}
        <p className="cx-help">The stored thumbnail is a preview. It is not model-analyzed evidence unless sampled frames or slides are listed above.</p>
      </div>

      <div className="cx-block">
        <div className="cx-row-between">
          <div>
            <h3 className="cx-kicker">Human review</h3>
            <p className="cx-value-sm">{reviewStatusLabel(classification.reviewStatus)}</p>
          </div>
          {needsReview ? <Link className="cx-btn" to={REVIEW_PATH}>Open genre review</Link> : null}
        </div>
      </div>

      <details className="cx-disclosure">
        <summary>
          <span>How this classification was produced</span>
          <LuChevronDown size={15} aria-hidden="true" />
        </summary>
        <div className="cx-disclosure-body">
          <p className="cx-prose">
            An AI model classified this content from the evidence listed above. The result was stored
            {classification.classifiedAt ? ` on ${formatTimestamp(classification.classifiedAt, timezone)}` : ''}
            {classification.modelId ? ` using ${classification.modelId}` : ''}.
            This page only reads the stored result. It never calls OpenAI or Gemini.
          </p>
        </div>
      </details>
    </section>
  );
}
