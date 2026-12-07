import { useId, useState } from 'react';
import { LuBookText, LuChevronDown, LuCode, LuQuote } from 'react-icons/lu';
import { formatTimestamp } from '../format';
import { classificationPresent, evidenceModeLabel, platformLabel, reviewStatusLabel } from './contentModel';

const CAPTION_CLAMP = 240;

/**
 * The creator's own words, rendered as plain text and kept exactly as stored.
 * It is a different thing from the AI-generated title and summary.
 */
export function CaptionDisclosure({ caption }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const long = caption.length > CAPTION_CLAMP || caption.split('\n').length > 4;
  return (
    <section className="cx-panel cx-caption" aria-label="Original caption">
      <header className="cx-panel-head">
        <div>
          <h2 className="cx-heading"><LuQuote size={16} aria-hidden="true" className="cx-heading-icon" />Original creator caption</h2>
          <p className="cx-subtle">Written by the creator. Separate from the AI-generated title and summary.</p>
        </div>
      </header>
      {caption ? (
        <>
          <p id={id} className={`cx-caption-text${long && !open ? ' is-clamped' : ''}`}>{caption}</p>
          {long ? (
            <button type="button" className="cx-link-button" aria-expanded={open} aria-controls={id} onClick={() => setOpen((value) => !value)}>
              {open ? 'Collapse caption' : 'Show full caption'}
            </button>
          ) : null}
        </>
      ) : <p className="cx-empty is-compact">No creator caption is stored for this content.</p>}
    </section>
  );
}

function Row({ label, value, mono = false }) {
  const empty = value == null || value === '';
  return (
    <div className="cx-kv-row">
      <dt>{label}</dt>
      <dd className={`${mono && !empty ? 'is-mono' : ''}${empty ? ' is-quiet' : ''}`.trim() || undefined}>{empty ? 'Not recorded' : value}</dd>
    </div>
  );
}

/** Raw identifiers and versions. Kept out of the hero and collapsed by default. */
export function TechnicalProvenance({ detail, timezone }) {
  const { content, classification } = detail;
  const present = classificationPresent(classification);
  return (
    <details className="cx-panel cx-disclosure is-panel" id="technical-provenance">
      <summary>
        <span className="cx-heading"><LuCode size={16} aria-hidden="true" className="cx-heading-icon" />Technical provenance</span>
        <LuChevronDown size={15} aria-hidden="true" />
      </summary>
      <div className="cx-disclosure-body">
        <dl className="cx-kv">
          <Row label="Content ID" value={content.contentId} mono />
          <Row label="Provider content ID" value={content.platformContentId} mono />
          <Row label="Observation timestamp" value={content.observedAt ? formatTimestamp(content.observedAt, timezone) : null} />
          <Row label="Ownership evidence (stored key)" value={content.relationshipEvidence} mono />
          {present ? (
            <>
              <Row label="Classification version" value={classification.version != null ? String(classification.version) : null} />
              <Row label="Recorded model" value={classification.modelId} mono />
              <Row label="Prompt version" value={classification.promptVersion} mono />
              <Row label="Taxonomy version" value={classification.taxonomyVersion} mono />
              <Row label="Evidence mode" value={classification.evidenceLevel ? evidenceModeLabel(classification.evidenceLevel) : null} />
              <Row label="Classification status" value={classification.status} mono />
              <Row label="Review status" value={reviewStatusLabel(classification.reviewStatus)} />
              <Row label="Classification timestamp" value={classification.classifiedAt ? formatTimestamp(classification.classifiedAt, timezone) : null} />
            </>
          ) : <Row label="Classification" value="Not available" />}
        </dl>
      </div>
    </details>
  );
}

function methodologyItems(detail, timezone) {
  const platform = detail.content.platform;
  const formulas = detail.engagement?.formulas;
  const items = [
    {
      id: 'observations',
      title: 'Stored provider observations',
      body: [
        'Every count on this page comes from a stored observation. It was true when it was collected and is not a live provider count.',
        `Times are stored in UTC and shown in ${timezone}.`,
      ],
    },
    {
      id: 'missing',
      title: 'Missing metrics',
      body: [
        'A metric the provider did not return stays unavailable. It is never shown as zero.',
        'Plays, shares, saves and reach appear only when they are stored for this content.',
      ],
    },
    {
      id: 'derived',
      title: 'Derived metrics',
      body: [
        formulas?.viewBased ? `View-based engagement: ${formulas.viewBased}.` : 'View-based engagement is derived by the server from stored likes, comments and views.',
        formulas?.rates || 'The page shows the value the server derived. It does not recompute it.',
        'Change, velocity and momentum come from stored observations. Momentum needs at least three of them.',
      ],
    },
    {
      id: 'classification',
      title: 'Classification evidence and confidence',
      body: [
        'Genres, summary, intent, topics and keywords come from a stored AI classification of the evidence supplied to the model.',
        'Model-reported confidence is the model\u2019s own statement. It is uncalibrated and is not measured accuracy.',
        'Sampled video frames do not represent the entire video. A stored thumbnail is a preview, not model-analyzed evidence.',
      ],
    },
    {
      id: 'review',
      title: 'Review status',
      body: [
        'Review status records whether a person has checked the stored classification. Unreviewed means no one has yet.',
        'When the structured fields and the stored explanation disagree, both are shown as stored and neither is changed here.',
      ],
    },
    {
      id: 'ownership',
      title: 'Ownership evidence',
      body: [
        detail.dataQuality?.ownershipLimitation || 'A different owner ID is evidence of an ownership difference. It is not proof of an official collaboration.',
      ],
    },
    {
      id: 'provider',
      title: `${platformLabel(platform)} restrictions`,
      body: platform === 'youtube'
        ? ['Derived YouTube analytics stay withheld until they are approved, so engagement, history and momentum can be restricted.', 'Related content is not offered for YouTube.']
        : [detail.relatedContent?.matchingNote || 'Related content uses a deterministic match on stored classifications. Instagram only.'],
    },
    {
      id: 'limits',
      title: 'Observation history limits',
      body: [
        'History only contains observations that were collected. Gaps are not interpolated and values collected under different definitions are not combined.',
        'Opening this page does not start a collection, a provider request or a classification. Live inference is disabled and this page never calls OpenAI or Gemini.',
      ],
    },
  ];
  return items;
}

export function Methodology({ detail, timezone }) {
  const items = methodologyItems(detail, timezone);
  return (
    <details className="cx-panel cx-disclosure is-panel cx-method" id="methodology">
      <summary>
        <span className="cx-heading"><LuBookText size={16} aria-hidden="true" className="cx-heading-icon" />Transparency and methodology</span>
        <LuChevronDown size={15} aria-hidden="true" />
      </summary>
      <div className="cx-disclosure-body">
        <p className="cx-subtle">How to read the numbers and labels on this page. Limits that matter for a specific value are also shown beside it.</p>
        <div className="cx-accordion">
          {items.map((item) => (
            <details key={item.id} className="cx-disclosure is-flat">
              <summary>
                <span>{item.title}</span>
                <LuChevronDown size={15} aria-hidden="true" />
              </summary>
              <div className="cx-disclosure-body">
                {item.body.map((line) => <p key={line} className="cx-prose">{line}</p>)}
              </div>
            </details>
          ))}
        </div>
      </div>
    </details>
  );
}
